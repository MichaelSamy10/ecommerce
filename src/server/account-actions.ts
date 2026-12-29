"use server";

import { after } from "next/server";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { checkSignUp, ORDER_TOKEN, type SignUpErrors } from "@/lib/account";
import { hashPassword } from "@/lib/password";
import { routes } from "@/lib/routes";
import { sendWelcomeEmail } from "./account-emails";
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
 * Creates an account and signs this browser in (J-08, FR-018). The guest cart isn't touched, so it
 * is still there. Signing up from an order's confirmation page also puts that order on the account.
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
      return { userId: user.id, token: await createSession(tx, user.id) };
    });
  } catch (e) {
    // The same email signed up a moment ago (e.g. a second tap that raced the first).
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { status: "taken" };
    throw e;
  }

  await writeSession(created.token);
  after(async () => {
    await sendWelcomeEmail(created.userId);
    await deleteExpiredSessions().catch(() => {});
  });
  return { status: "created" };
}

/** Signs out and opens the home page. The cart stays in this browser. */
export async function signOut(form: FormData): Promise<void> {
  await endSession();
  const locale = String(form.get("locale"));
  redirect({ href: routes.home, locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });
}
