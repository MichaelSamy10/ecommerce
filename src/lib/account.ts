import { z } from "zod";
import { checkFields, deliverySchema } from "./checkout";
import { routes } from "./routes";

/** Sign-up rules (FR-018), shared by the form and the server. Name, email and mobile as at checkout. */
export const PASSWORD_MIN = 8;

export const signUpSchema = z.object({
  name: deliverySchema.shape.name,
  email: deliverySchema.shape.email,
  mobile: deliverySchema.shape.mobile,
  // Kept exactly as typed: spaces can be part of a password.
  password: z.string().min(1, "required").min(PASSWORD_MIN, "password").max(128),
});

export type SignUpDetails = z.infer<typeof signUpSchema>;
export type SignUpField = keyof SignUpDetails;
export const SIGN_UP_FIELDS = Object.keys(signUpSchema.shape) as SignUpField[];
export type SignUpErrors = Partial<Record<SignUpField, string>>;

/** Returns the clean values, or one error code per field. */
export const checkSignUp = (input: Record<string, unknown>) => checkFields<SignUpDetails>(signUpSchema, input);

/** Sign-in (J-09). The password's length isn't checked: a short one is simply not the right one. */
const signInSchema = z.object({
  email: signUpSchema.shape.email,
  password: z.string().min(1, "required").max(128),
});
export type SignInDetails = z.infer<typeof signInSchema>;
export type SignInField = keyof SignInDetails;
export const SIGN_IN_FIELDS = Object.keys(signInSchema.shape) as SignInField[];
export type SignInErrors = Partial<Record<SignInField, string>>;
export const checkSignIn = (input: Record<string, unknown>) => checkFields<SignInDetails>(signInSchema, input);

/** Asking for a reset link (J-10). */
const emailSchema = z.object({ email: signUpSchema.shape.email });
export const checkEmail = (input: Record<string, unknown>) => checkFields<z.infer<typeof emailSchema>>(emailSchema, input);

/** A new password, typed twice (J-10). */
const newPasswordSchema = z
  .object({ password: signUpSchema.shape.password, confirm: z.string().min(1, "required") })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });
export type NewPassword = z.infer<typeof newPasswordSchema>;
export const checkNewPassword = (input: Record<string, unknown>) => checkFields<NewPassword>(newPasswordSchema, input);

/** My account → Profile (J-11). The email can't be changed. */
export const profileSchema = signUpSchema.pick({ name: true, mobile: true });

/** Changing the password while signed in (J-11): the current one is needed too. */
export const checkPasswordChange = (input: Record<string, unknown>) => {
  const next = checkNewPassword(input);
  const current = typeof input.current === "string" && input.current ? undefined : "required";
  return next.ok && !current
    ? { ok: true as const, value: { ...next.value, current: String(input.current) } }
    : { ok: false as const, errors: { ...(next.ok ? {} : next.errors), ...(current && { current }) } };
};

/** The secret in a reset link. */
export const RESET_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** The secret in an order's confirmation link. */
export const ORDER_TOKEN = /^[A-Za-z0-9_-]{32}$/;

/**
 * Where to go after signing up or in: the page the shopper came from (`?next=`), without its language.
 * Only a page of this store: anything else, such as a link to another site, becomes the home page.
 */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.length > 500) return routes.home;
  const base = "http://store.invalid";
  const url = URL.canParse(next, base) ? new URL(next, base) : null;
  if (!url || url.origin !== base || url.pathname.startsWith("//")) return routes.home;
  if ([routes.signUp, routes.signIn, routes.forgotPassword, routes.resetPassword].some((p) => url.pathname === p) || url.pathname.startsWith("/api/")) return routes.home;
  return url.pathname + url.search;
}

/** After an admin signs in: the page of the panel they came from, else the dashboard. */
export function safeAdminNext(next: unknown): string {
  const path = safeNext(next);
  return /^\/admin(\/|\?|$)/.test(path) && !path.startsWith(routes.admin.signIn) ? path : routes.admin.home;
}

/** After signing up from the confirmation page (`?order=`), back to that order; otherwise `next`. */
export function afterSignUp(order: unknown, next: unknown): string {
  return typeof order === "string" && ORDER_TOKEN.test(order) ? routes.orderConfirmation(order) : safeNext(next);
}
