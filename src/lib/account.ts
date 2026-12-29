import { z } from "zod";
import { deliverySchema } from "./checkout";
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
export function checkSignUp(input: Record<string, unknown>): { ok: true; value: SignUpDetails } | { ok: false; errors: SignUpErrors } {
  const result = signUpSchema.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  const errors: SignUpErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as SignUpField;
    if (!errors[field]) errors[field] = issue.code === "too_big" ? "tooLong" : issue.message;
  }
  return { ok: false, errors };
}

/** The secret in an order's confirmation link. */
export const ORDER_TOKEN = /^[A-Za-z0-9_-]{32}$/;

/**
 * Where to go after signing up: the page the shopper came from (`?next=`), without its language.
 * Only a page of this store: anything else, such as a link to another site, becomes the home page.
 */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.length > 500) return routes.home;
  const base = "http://store.invalid";
  const url = URL.canParse(next, base) ? new URL(next, base) : null;
  if (!url || url.origin !== base || url.pathname.startsWith("//")) return routes.home;
  if ([routes.signUp, routes.signIn].some((p) => url.pathname === p) || url.pathname.startsWith("/api/")) return routes.home;
  return url.pathname + url.search;
}

/** After signing up from the confirmation page (`?order=`), back to that order; otherwise `next`. */
export function afterSignUp(order: unknown, next: unknown): string {
  return typeof order === "string" && ORDER_TOKEN.test(order) ? routes.orderConfirmation(order) : safeNext(next);
}
