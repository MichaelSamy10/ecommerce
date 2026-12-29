"use server";

import { after } from "next/server";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { checkSignIn, checkSignUp, ORDER_TOKEN, type SignInErrors, type SignUpErrors } from "@/lib/account";
import { hashPassword, verifyPassword } from "@/lib/password";
import { routes } from "@/lib/routes";
import { sendWelcomeEmail } from "./account-emails";
import { clearSignInTries, deleteOldSignInTries, takeSignInTry } from "./attempts";
import { forgetGuestCart, mergeGuestCart } from "./cart";
import { db } from "./db";
import { createSession, deleteExpiredSessions, endSession, writeSession } from "./session";

export type SignUpResult =
  | { status: "created" }
  | { status: "invalid"; errors: SignUpErrors }
  /** an account with this email exists */
  | { status: "taken" };

const signUpExtras = z.object({
  marketing: z.boolean(),
  locale: z.enum(routing.locales),
  /** the secret of the guest order this started from, if any (FR-037) */
  order: z.string().regex(ORDER_TOKEN).nullable(),
});

/**
 * Creates an account and signs this browser in (J-08, FR-018). The guest cart moves to the account
 * (FR-010). Signing up from an order's confirmation page also puts that order on the account.
 * The welcome email goes out after the response: if it fails, the account is not affected.
 */
export async function signUp(input: Record<string, unknown>): Promise<SignUpResult> {
  const extras = signUpExtras.safeParse(input);
  if (!extras.success) throw new Error("Invalid sign-up request");
  const checked = checkSignUp(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { name, email, mobile, password } = checked.value;
  const { marketing, locale, order } = extras.data;

  if (await db.user.findUnique({ where: { email }, select: { id: true } })) return { status: "taken" };
  const passwordHash = await hashPassword(password);
  let created: { userId: string; token: string };
  try {
    created = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, mobile, passwordHash, language: locale, marketingOptIn: marketing },
        select: { id: true },
      });
      if (order) await tx.order.updateMany({ where: { accessToken: order, userId: null }, data: { userId: user.id } });
      await mergeGuestCart(tx, user.id);
      return { userId: user.id, token: await createSession(tx, user.id) };
    });
  } catch (e) {
    // The same email signed up a moment ago (e.g. a second tap that raced the first).
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { status: "taken" };
    throw e;
  }

  await writeSession(created.token);
  await forgetGuestCart();
  after(async () => {
    await sendWelcomeEmail(created.userId);
    await deleteExpiredSessions().catch(() => {});
  });
  return { status: "created" };
}

export type SignInResult =
  /** merged: items saved on the account earlier joined the ones in this browser's cart */
  | { status: "signedIn"; merged: boolean }
  | { status: "invalid"; errors: SignInErrors }
  /** the email or the password is wrong; never says which */
  | { status: "wrong" }
  /** 5 failures in 15 minutes: no tries for this many minutes */
  | { status: "paused"; minutes: number };

// Checked when the email has no account, so the answer takes as long as for one that has.
let decoy: Promise<string> | undefined;

/** Signs this browser in (J-09, FR-018) and merges its guest cart with the saved one (FR-010). */
export async function signIn(input: Record<string, unknown>): Promise<SignInResult> {
  const checked = checkSignIn(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { email, password } = checked.value;

  const minutes = await takeSignInTry(email);
  if (minutes !== null) return { status: "paused", minutes };
  const user = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true, status: true } });
  const right = await verifyPassword(password, user?.passwordHash ?? (await (decoy ??= hashPassword("no such account"))));
  if (!user || !right || user.status !== "active") return { status: "wrong" };

  const { token, merged } = await db.$transaction(async (tx) => {
    const merged = await mergeGuestCart(tx, user.id);
    return { merged, token: await createSession(tx, user.id) };
  });
  await clearSignInTries(email);
  await writeSession(token);
  await forgetGuestCart();
  after(() => Promise.all([deleteExpiredSessions(), deleteOldSignInTries()]).catch(() => {}));
  return { status: "signedIn", merged };
}

/** Signs out and opens the home page. The cart stays on the account, for the next sign-in. */
export async function signOut(form: FormData): Promise<void> {
  await endSession();
  const locale = String(form.get("locale"));
  redirect({ href: routes.home, locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });
}
