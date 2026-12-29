import { revalidateTag } from "next/cache";
import { after, type NextRequest } from "next/server";
import { postCallbackString, verify } from "@/lib/paymob-hmac";
import { sendOrderEmails } from "@/server/order-emails";
import { applyPaymentResult } from "@/server/payments";
import { hmacSecret, outcomeOf } from "@/server/paymob";

/**
 * Paymob's server notification for a card payment (FR-015, NFR-005): a POST with the transaction
 * as JSON and its signature in `?hmac=`. Only a correctly signed TRANSACTION changes an order.
 * Answers 200 for anything it has handled or can safely ignore, so Paymob stops resending it.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { type?: string; obj?: Record<string, unknown> } | null;
  if (!body?.obj || body.type !== "TRANSACTION") return Response.json({ ok: true, ignored: true });

  const obj = body.obj;
  if (!verify(postCallbackString(obj), request.nextUrl.searchParams.get("hmac"), hmacSecret())) {
    console.warn("[paymob] callback with a wrong signature was ignored");
    return Response.json({ ok: false }, { status: 401 });
  }

  const order = (obj.order ?? {}) as { id?: unknown; merchant_order_id?: unknown };
  const reference = typeof order.merchant_order_id === "string" ? order.merchant_order_id : "";
  const result = await applyPaymentResult({
    reference,
    gatewayOrderId: String(order.id ?? ""),
    transactionId: String(obj.id ?? ""),
    amount: Number(obj.amount_cents),
    outcome: outcomeOf(obj as Parameters<typeof outcomeOf>[0]),
    raw: safeRaw(obj),
  });
  if (!result) {
    console.warn(`[paymob] callback for an unknown payment reference "${reference}"`);
    return Response.json({ ok: true, ignored: true });
  }

  if (result.newlyPaid) after(() => sendOrderEmails(result.orderId));
  // A cancelled order gave its units back: product pages and listings show them again.
  if (result.status === "cancelled") revalidateTag("products", "max");
  return Response.json({ ok: true });
}

/** What is kept from the callback: the result and amounts, and the card's masked last digits only. */
function safeRaw(obj: Record<string, unknown>) {
  const source = (obj.source_data ?? {}) as Record<string, unknown>;
  const data = (obj.data ?? {}) as Record<string, unknown>;
  return {
    id: String(obj.id ?? ""),
    amount_cents: Number(obj.amount_cents),
    currency: String(obj.currency ?? ""),
    success: obj.success === true,
    pending: obj.pending === true,
    is_voided: obj.is_voided === true,
    is_refunded: obj.is_refunded === true,
    error_occured: obj.error_occured === true,
    created_at: String(obj.created_at ?? ""),
    card: { type: String(source.sub_type ?? ""), last4: String(source.pan ?? "").slice(-4) },
    message: String(data.message ?? ""),
    txn_response_code: String(data.txn_response_code ?? ""),
  };
}
