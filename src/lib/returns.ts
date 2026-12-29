import { z } from "zod";
import { MOBILE_PATTERN, normaliseMobile, westernDigits } from "./checkout";

/** Return rules (J-14, FR-024), shared by the order page, the form and the server. */

export const RETURN_REASONS = ["wrong_size", "damaged", "not_as_described", "changed_mind"] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

type Item = { quantity: number; finalSale: boolean; /** already in a return */ returned: number };

export type ReturnWindow =
  | { state: "open"; until: Date }
  | { state: "ended"; on: Date }
  /** every item is final sale */
  | { state: "finalSale" }
  /** everything that can be returned already is */
  | { state: "nothingLeft" };

export const canReturn = (i: Item) => (i.finalSale ? 0 : Math.max(0, i.quantity - i.returned));

/** Whether items of an order can be sent back now. Null before it is delivered. */
export function returnWindow(order: { status: string; deliveredAt: Date | null; items: Item[] }, days: number, now: Date): ReturnWindow | null {
  if (order.status !== "delivered" || !order.deliveredAt) return null;
  if (order.items.every((i) => i.finalSale)) return { state: "finalSale" };
  const until = new Date(order.deliveredAt.getTime() + days * 86_400_000);
  if (now > until) return { state: "ended", on: until };
  return order.items.some((i) => canReturn(i) > 0) ? { state: "open", until } : { state: "nothingLeft" };
}

/** An Egyptian IBAN: EG and 27 digits, with its check digits right. */
export function isEgyptianIban(iban: string): boolean {
  if (!/^EG\d{27}$/.test(iban)) return false;
  return BigInt(`${iban.slice(4)}1416${iban.slice(2, 4)}`) % BigInt(97) === BigInt(1); // E=14, G=16
}

const clean = (v: string) => westernDigits(v).replace(/[\s-]/g, "").toUpperCase();

const requestSchema = z.object({
  items: z
    .array(z.object({ id: z.number().int().positive(), quantity: z.number().int().min(1).max(99) }))
    .min(1, "noItems")
    .max(100)
    .refine((items) => new Set(items.map((i) => i.id)).size === items.length, "noItems"),
  reason: z.enum(RETURN_REASONS, "required"),
  comment: z.string().trim().max(500),
  /** how a cash order is refunded; card orders go back to the card */
  method: z.enum(["card", "bank", "wallet"], "required"),
  account: z.string().max(60),
});

/** The IBAN or wallet number without spaces, or what is wrong with it. */
function checkAccount(method: unknown, typed: unknown): { value: string; error?: string } {
  if (method !== "bank" && method !== "wallet") return { value: "" };
  const value = method === "bank" ? clean(String(typed ?? "")) : normaliseMobile(String(typed ?? ""));
  if (!value) return { value, error: "required" };
  if (method === "bank") return isEgyptianIban(value) ? { value } : { value, error: "iban" };
  return MOBILE_PATTERN.test(value) ? { value } : { value, error: "mobile" };
}
export type ReturnDetails = z.infer<typeof requestSchema>;
export type ReturnErrors = Partial<Record<keyof ReturnDetails | "photos", string>>;

/** The clean request, or one error code per field (translated in checkout.errors). */
export function checkReturn(input: unknown): { ok: true; value: ReturnDetails } | { ok: false; errors: ReturnErrors } {
  const result = requestSchema.safeParse(input);
  const { method, account } = (input ?? {}) as Record<string, unknown>;
  const checked = checkAccount(method, account);
  if (result.success && !checked.error) return { ok: true, value: { ...result.data, account: checked.value } };
  const errors: ReturnErrors = checked.error ? { account: checked.error } : {};
  for (const issue of result.error?.issues ?? []) {
    const field = issue.path[0] as keyof ReturnDetails;
    errors[field] ??= issue.code === "too_big" ? "tooLong" : issue.message;
  }
  return { ok: false, errors };
}
