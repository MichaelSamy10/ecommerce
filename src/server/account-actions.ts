"use server";

import { after } from "next/server";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  checkEmail,
  checkNewPassword,
  checkSignIn,
  checkSignUp,
  ORDER_TOKEN,
  RESET_TOKEN,
  type NewPassword,
  type SignInErrors,
  type SignUpErrors,
} from "@/lib/account";
import { hashPassword, verifyPassword } from "@/lib/password";
import { routes } from "@/lib/routes";
import { sendResetEmail, sendWelcomeEmail } from "./account-emails";
import { clearTries, deleteOldTries, takeTry } from "./attempts";
import { forgetGuestCart, mergeGuestCart } from "./cart";
import { db } from "./db";
import { createSession, deleteExpiredSessions, endSession, hashOf, writeSession } from "./session";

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

type Refused = Exclude<SignInResult, { status: "signedIn" }>;

/** Checks an email and password, with the pause after 5 failures. Store and admin share it. */
async function checkCredentials(input: Record<string, unknown>): Promise<{ user: { id: string; role: "customer" | "admin" }; email: string } | Refused> {
  const checked = checkSignIn(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { email, password } = checked.value;

  const minutes = await takeTry("sign-in", email);
  if (minutes !== null) return { status: "paused", minutes };
  const user = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true, status: true, role: true } });
  const right = await verifyPassword(password, user?.passwordHash ?? (await (decoy ??= hashPassword("no such account"))));
  if (!user || !right || user.status !== "active") return { status: "wrong" };
  return { user, email };
}

/** Admin sign in (J-17, FR-027). A customer's account gets the same answer as a wrong password. */
export async function adminSignIn(input: Record<string, unknown>): Promise<{ status: "signedIn" } | Refused> {
  const found = await checkCredentials(input);
  if ("status" in found) return found;
  if (found.user.role !== "admin") return { status: "wrong" };
  const token = await db.$transaction((tx) => createSession(tx, found.user.id));
  await clearTries("sign-in", found.email);
  await writeSession(token);
  return { status: "signedIn" };
}

/** Signs this browser in (J-09, FR-018) and merges its guest cart with the saved one (FR-010). */
export async function signIn(input: Record<string, unknown>): Promise<SignInResult> {
  const found = await checkCredentials(input);
  if ("status" in found) return found;
  const { user, email } = found;

  const { token, merged } = await db.$transaction(async (tx) => {
    const merged = await mergeGuestCart(tx, user.id);
    return { merged, token: await createSession(tx, user.id) };
  });
  await clearTries("sign-in", email);
  await writeSession(token);
  await forgetGuestCart();
  after(() => Promise.all([deleteExpiredSessions(), deleteOldTries()]).catch(() => {}));
  return { status: "signedIn", merged };
}

export type AskResetResult = { status: "sent" } | { status: "invalid"; errors: { email?: string } };

/**
 * Emails a link to choose a new password (J-10, FR-019). The answer is the same whether or not the
 * email has an account; everything that depends on it happens after responding, so timing doesn't
 * tell either.
 */
export async function askReset(input: Record<string, unknown>): Promise<AskResetResult> {
  const checked = checkEmail(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const locale = z.enum(routing.locales).parse(input.locale);
  after(async () => {
    // Nobody can flood an inbox: at most 5 links in 15 minutes.
    if ((await takeTry("reset", checked.value.email)) === null) await sendResetEmail(checked.value.email, locale);
  });
  return { status: "sent" };
}

export type ResetResult =
  | { status: "changed"; admin: boolean }
  | { status: "invalid"; errors: Partial<Record<keyof NewPassword, string>> }
  /** the link is too old, was used, or never existed */
  | { status: "expired" };

/** Saves a new password from a reset link, signs this browser in and every other one out (FR-019). */
export async function resetPassword(input: Record<string, unknown>): Promise<ResetResult> {
  const checked = checkNewPassword(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const link = { tokenHash: hashOf(z.string().regex(RESET_TOKEN).parse(input.token)), expiresAt: { gt: new Date() } };
  if (!(await db.passwordReset.findFirst({ where: link }))) return { status: "expired" };
  const passwordHash = await hashPassword(checked.value.password);

  const done = await db.$transaction(async (tx) => {
    const reset = await tx.passwordReset.findFirst({ where: link, include: { user: { select: { id: true, email: true, status: true, role: true } } } });
    // Deleting the link is what uses it up: of two requests at once, only one gets past here.
    if (!reset || reset.user.status !== "active" || (await tx.passwordReset.deleteMany({ where: link })).count === 0) return null;
    const { id, email, role } = reset.user;
    await tx.user.update({ where: { id }, data: { passwordHash } });
    await tx.passwordReset.deleteMany({ where: { userId: id } });
    await tx.session.deleteMany({ where: { userId: id } });
    await mergeGuestCart(tx, id);
    return { email, admin: role === "admin", token: await createSession(tx, id) };
  });
  if (!done) return { status: "expired" };
  await clearTries("sign-in", done.email);
  await writeSession(done.token);
  await forgetGuestCart();
  return { status: "changed", admin: done.admin };
}

/** Signs out and opens the home page, or the admin sign-in from the panel. The cart stays on the account. */
export async function signOut(form: FormData): Promise<void> {
  await endSession();
  const locale = String(form.get("locale"));
  redirect({ href: form.get("from") === "admin" ? routes.admin.signIn : routes.home, locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });
}
