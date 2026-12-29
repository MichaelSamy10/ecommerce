import { z } from "zod";

/** Delivery details rules (FR-012), shared by the form (as you type) and the server (on Continue). */

/** Arabic-Indic and Persian digits typed on an Arabic keyboard count as 0–9. */
export function westernDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
}

/** "010 1234 5678" or "٠١٠١٢٣٤٥٦٧٨" → "01012345678". */
export function normaliseMobile(value: string): string {
  return westernDigits(value).replace(/[\s\-()]/g, "");
}

export const MOBILE_PATTERN = /^01\d{9}$/;

const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => text(max).min(1, "required");

/** Error codes are translated in checkout.errors. */
export const deliverySchema = z.object({
  name: required(100).min(2, "name"),
  mobile: z
    .string()
    .transform(normaliseMobile)
    .pipe(z.string().min(1, "required").regex(MOBILE_PATTERN, "mobile")),
  email: required(200).pipe(z.email("email")).transform((e) => e.toLowerCase()),
  governorate: required(50),
  city: required(100),
  street: required(200),
  building: required(50),
  floor: text(20),
  apartment: text(20),
  notes: text(300),
});

export type DeliveryDetails = z.infer<typeof deliverySchema>;
export type DeliveryField = keyof DeliveryDetails;
export const DELIVERY_FIELDS = Object.keys(deliverySchema.shape) as DeliveryField[];

/** A saved address follows the same rules (J-11), without the email. */
export const addressSchema = deliverySchema.omit({ email: true });
export type AddressDetails = z.infer<typeof addressSchema>;
export type AddressField = keyof AddressDetails;
export const ADDRESS_FIELDS = Object.keys(addressSchema.shape) as AddressField[];

export type FieldErrors = Partial<Record<DeliveryField, string>>;

/** Checks the details; returns the clean values, or one error code per field. */
export function checkDelivery(
  input: Record<string, unknown>,
): { ok: true; value: DeliveryDetails } | { ok: false; errors: FieldErrors } {
  return checkFields(deliverySchema, input);
}

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: Partial<Record<keyof T, string>> };

/** Checks a form against its rules; one error code per field, translated in checkout.errors. */
export function checkFields<T>(schema: z.ZodType<T>, input: Record<string, unknown>): Checked<T> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  const errors: Partial<Record<keyof T, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof T;
    if (!errors[field]) errors[field] = issue.code === "too_big" ? "tooLong" : issue.message;
  }
  return { ok: false, errors };
}
