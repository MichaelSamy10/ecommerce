import { revalidateTag } from "next/cache";
import { after, NextResponse, type NextRequest } from "next/server";
import { getCallbackString, verify } from "@/lib/paymob-hmac";
import { routes } from "@/lib/routes";
import { CART_COOKIE, readCartToken } from "@/server/cart";
import { db } from "@/server/db";
import { sendOrderEmails } from "@/server/order-emails";
import { applyPaymentResult } from "@/server/payments";
import { hmacSecret, outcomeOf } from "@/server/paymob";

/**
 * Where Paymob sends the shopper after the payment page (S-10 → S-11 or S-09). The result arrives
 * as signed query parameters, the same fields as the server callback, so it is applied here too:
 * whichever of the two comes first updates the order, the other finds it done.
 * - paid → the confirmation page
 * - still being confirmed → the confirmation page, which says "Confirming your payment"
 * - declined or cancelled → back to Payment and review, cart kept, with "Payment didn't go through"
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin), 303);

  if (!verify(getCallbackString(q), q.get("hmac"), hmacSecret())) {
    console.warn("[paymob] return with a wrong signature was ignored");
    return to(routes.cart);
  }

  const result = await applyPaymentResult({
    reference: q.get("merchant_order_id") ?? "",
    gatewayOrderId: q.get("order") ?? q.get("order_id") ?? "",
    transactionId: q.get("id") ?? "",
    amount: Number(q.get("amount_cents")),
    outcome: outcomeOf({ success: q.get("success"), pending: q.get("pending"), is_voided: q.get("is_voided"), is_refunded: q.get("is_refunded") }),
    raw: {
      id: q.get("id") ?? "",
      amount_cents: Number(q.get("amount_cents")),
      success: q.get("success") === "true",
      pending: q.get("pending") === "true",
      card: { type: q.get("source_data.sub_type") ?? "", last4: (q.get("source_data.pan") ?? "").slice(-4) },
      message: q.get("data.message") ?? "",
      via: "redirect",
    },
  });
  if (!result) return to(routes.cart);

  if (result.newlyPaid) after(() => sendOrderEmails(result.orderId));
  if (result.status === "cancelled") revalidateTag("products", "max");
  if (result.status === "cancelled" && !result.paid) {
    return to(`/${result.language}${routes.checkoutReview}?payment=failed`);
  }

  const res = to(`/${result.language}${routes.orderConfirmation(result.accessToken)}`);
  // Forget the cart only if it is gone: it may hold items added while paying, or be a newer one.
  const token = await readCartToken();
  if (token && !(await db.cart.findUnique({ where: { guestToken: token }, select: { id: true } }))) res.cookies.delete(CART_COOKIE);
  return res;
}
