import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paymob signs each transaction callback with HMAC-SHA512 (hex) over these fields, in this order,
 * joined with no separator, using the merchant's HMAC secret (Paymob docs: "HMAC Transaction
 * Callback"). The server POST nests them (`obj.order.id`); the shopper's GET redirect flattens them
 * into query parameters (`order`, `source_data.pan`), so each field lists both spellings.
 */
const FIELDS: { post: string; get: string }[] = [
  { post: "amount_cents", get: "amount_cents" },
  { post: "created_at", get: "created_at" },
  { post: "currency", get: "currency" },
  { post: "error_occured", get: "error_occured" },
  { post: "has_parent_transaction", get: "has_parent_transaction" },
  { post: "id", get: "id" },
  { post: "integration_id", get: "integration_id" },
  { post: "is_3d_secure", get: "is_3d_secure" },
  { post: "is_auth", get: "is_auth" },
  { post: "is_capture", get: "is_capture" },
  { post: "is_refunded", get: "is_refunded" },
  { post: "is_standalone_payment", get: "is_standalone_payment" },
  { post: "is_voided", get: "is_voided" },
  { post: "order.id", get: "order" },
  { post: "owner", get: "owner" },
  { post: "pending", get: "pending" },
  { post: "source_data.pan", get: "source_data.pan" },
  { post: "source_data.sub_type", get: "source_data.sub_type" },
  { post: "source_data.type", get: "source_data.type" },
  { post: "success", get: "success" },
];

function pick(obj: unknown, path: string): string {
  let v: unknown = obj;
  for (const key of path.split(".")) v = v && typeof v === "object" ? (v as Record<string, unknown>)[key] : undefined;
  return v === undefined || v === null ? "" : String(v);
}

/** The string Paymob signs, from the `obj` of a server callback. */
export function postCallbackString(obj: unknown): string {
  return FIELDS.map((f) => pick(obj, f.post)).join("");
}

/** The string Paymob signs, from the query of the shopper's redirect. Accepts `order` or `order_id`. */
export function getCallbackString(query: URLSearchParams): string {
  return FIELDS.map((f) => {
    if (f.get === "order") return query.get("order") ?? query.get("order_id") ?? "";
    return query.get(f.get) ?? "";
  }).join("");
}

export function sign(data: string, secret: string): string {
  return createHmac("sha512", secret).update(data).digest("hex");
}

/** Compares in constant time, so a forged callback can't be guessed a byte at a time. */
export function verify(data: string, received: string | null | undefined, secret: string): boolean {
  if (!received || !secret) return false;
  const expected = Buffer.from(sign(data, secret), "hex");
  const got = Buffer.from(received.trim().toLowerCase(), "hex");
  return got.length === expected.length && timingSafeEqual(got, expected);
}
