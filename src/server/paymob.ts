import "server-only";

/**
 * Paymob, the card gateway (J-07). Card details are typed on Paymob's hosted page, never on ours
 * (A3, C2). The keys come from the Paymob dashboard; test keys give a test checkout with test cards.
 */
type Config = { secretKey: string; publicKey: string; hmacSecret: string; integrationId: number; apiUrl: string; checkoutUrl: string };

function config(): Config | null {
  const integrationId = Number(process.env.PAYMOB_CARD_INTEGRATION_ID);
  const c = {
    secretKey: process.env.PAYMOB_SECRET_KEY ?? "",
    publicKey: process.env.PAYMOB_PUBLIC_KEY ?? "",
    hmacSecret: process.env.PAYMOB_HMAC_SECRET ?? "",
    integrationId,
    apiUrl: (process.env.PAYMOB_API_URL || "https://accept.paymob.com").replace(/\/$/, ""),
    checkoutUrl: (process.env.PAYMOB_CHECKOUT_URL || "https://eg.checkout.paymob.com").replace(/\/$/, ""),
  };
  return c.secretKey && c.publicKey && c.hmacSecret && Number.isInteger(integrationId) && integrationId > 0 ? c : null;
}

/** Card is offered only when all four Paymob settings are present. */
export function cardConfigured(): boolean {
  return config() !== null;
}

export function hmacSecret(): string {
  return config()?.hmacSecret ?? "";
}

export type IntentionInput = {
  /** piastres, which is what Paymob calls cents */
  amount: number;
  reference: string;
  items: { name: string; amount: number; quantity: number }[];
  billing: { name: string; email: string; mobile: string; city: string; street: string; building: string; floor: string; apartment: string; governorate: string };
  notificationUrl: string;
  redirectionUrl: string;
};

export type Intention = { intentionId: string; gatewayOrderId: string; checkoutUrl: string };

/**
 * Creates a payment intention and returns the hosted page to send the shopper to. Throws when
 * Paymob is not set up, unreachable or refuses the request; the caller cancels the order then.
 */
export async function createIntention(input: IntentionInput): Promise<Intention> {
  const c = config();
  if (!c) throw new Error("Paymob is not configured");
  const [first, ...rest] = input.billing.name.trim().split(/\s+/);
  const na = (v: string) => v.trim() || "NA";

  const res = await fetch(`${c.apiUrl}/v1/intention/`, {
    method: "POST",
    headers: { Authorization: `Token ${c.secretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amount,
      currency: "EGP",
      payment_methods: [c.integrationId],
      // Paymob checks that the items add up to the amount, so delivery is one of them.
      items: input.items.map((i) => ({ name: i.name.slice(0, 50), amount: i.amount, quantity: i.quantity })),
      billing_data: {
        first_name: na(first ?? ""),
        last_name: na(rest.join(" ")),
        email: input.billing.email,
        phone_number: input.billing.mobile,
        street: na(input.billing.street),
        building: na(input.billing.building),
        floor: na(input.billing.floor),
        apartment: na(input.billing.apartment),
        city: na(input.billing.city),
        state: na(input.billing.governorate),
        country: "EG",
      },
      special_reference: input.reference,
      notification_url: input.notificationUrl,
      redirection_url: input.redirectionUrl,
      // Matches the 15 minutes an unpaid order is held (FR-017).
      expiration: 15 * 60,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { id?: string; intention_order_id?: number; client_secret?: string } | null;
  // Without Paymob's order id its result couldn't be matched to this payment (see applyPaymentResult).
  if (!res.ok || !body?.client_secret || !body.intention_order_id) {
    throw new Error(`Paymob intention failed: HTTP ${res.status} ${JSON.stringify(body)?.slice(0, 300)}`);
  }
  const url = new URL(c.checkoutUrl);
  url.searchParams.set("publicKey", c.publicKey);
  url.searchParams.set("clientSecret", body.client_secret);
  return { intentionId: String(body.id ?? ""), gatewayOrderId: String(body.intention_order_id), checkoutUrl: url.toString() };
}

export type RefundAnswer = { outcome: "refunded" | "failed" | "unknown"; transactionId: string | null; detail: string };

/**
 * Sends money back for a card payment, all or part of it. Never throws. "failed" only when Paymob
 * clearly refused; a timeout or a server error is "unknown", as the money may still have been sent.
 */
export async function refundTransaction(transactionId: string, amount: number): Promise<RefundAnswer> {
  const c = config();
  if (!c) return { outcome: "failed", transactionId: null, detail: "Paymob is not configured" };
  try {
    const res = await fetch(`${c.apiUrl}/api/acceptance/void_refund/refund`, {
      method: "POST",
      headers: { Authorization: `Token ${c.secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ transaction_id: transactionId, amount_cents: amount }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await res.json().catch(() => null)) as { id?: number; success?: boolean; pending?: boolean; detail?: unknown; message?: unknown } | null;
    const id = body?.id ? String(body.id) : null;
    const detail = `HTTP ${res.status} ${String(body?.detail ?? body?.message ?? "").slice(0, 200)}`.trim();
    if (res.ok && body?.success === true) return { outcome: "refunded", transactionId: id, detail };
    const refused = (res.ok && body?.success === false && body.pending !== true) || (res.status >= 400 && res.status < 500 && res.status !== 408);
    return { outcome: refused ? "failed" : "unknown", transactionId: id, detail };
  } catch (e) {
    return { outcome: "unknown", transactionId: null, detail: e instanceof Error ? e.message : String(e) };
  }
}

/** What a verified callback says happened. */
export type Outcome = "paid" | "failed" | "pending";

export function outcomeOf(t: { success: unknown; pending: unknown; is_voided?: unknown; is_refunded?: unknown }): Outcome {
  const yes = (v: unknown) => v === true || v === "true";
  if (yes(t.pending)) return "pending";
  if (yes(t.success) && !yes(t.is_voided) && !yes(t.is_refunded)) return "paid";
  return "failed";
}
