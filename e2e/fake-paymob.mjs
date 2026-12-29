// A stand-in for Paymob, for the J-07 end-to-end tests only: no real gateway or card is ever used.
// It answers "create intention" like Paymob, shows a payment page with Pay / Decline buttons, and
// sends the signed callbacks Paymob would: the server POST and the shopper's GET redirect.
// The signature is computed here independently of src/lib/paymob-hmac.ts, from Paymob's docs.
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_PAYMOB_PORT ?? 3199);
const SECRET_KEY = "test-secret-key";
const HMAC_SECRET = "test-hmac-secret";
const intentions = new Map(); // client_secret → intention
const refunds = new Map(); // transaction id → amounts asked back
let nextId = 900000;

const ORDER = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id",
  "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order.id",
  "owner", "pending", "source_data.pan", "source_data.sub_type", "source_data.type", "success",
];
const at = (obj, path) => path.split(".").reduce((v, k) => (v == null ? v : v[k]), obj);
const hmacOf = (obj) => createHmac("sha512", HMAC_SECRET).update(ORDER.map((k) => String(at(obj, k) ?? "")).join("")).digest("hex");

function transaction(intention, result) {
  return {
    id: nextId++,
    amount_cents: intention.body.amount,
    created_at: new Date().toISOString().replace("Z", ""),
    currency: "EGP",
    error_occured: false,
    has_parent_transaction: false,
    integration_id: intention.body.payment_methods[0],
    is_3d_secure: true,
    is_auth: false,
    is_capture: false,
    is_refunded: false,
    is_standalone_payment: true,
    is_voided: false,
    order: { id: intention.orderId, merchant_order_id: intention.body.special_reference },
    owner: 302852,
    pending: result === "pending",
    source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
    success: result === "paid",
    data: { message: result === "paid" ? "Approved" : "Declined" },
  };
}

async function notify(intention, result, amount = intention.body.amount) {
  const obj = { ...transaction(intention, result), amount_cents: amount };
  const url = new URL(intention.body.notification_url);
  url.searchParams.set("hmac", hmacOf(obj));
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "TRANSACTION", obj }) });
  return { status: res.status, obj };
}

function redirectUrl(intention, obj) {
  const url = new URL(intention.body.redirection_url);
  const flat = {
    ...Object.fromEntries(ORDER.filter((k) => !k.includes(".")).map((k) => [k, String(obj[k])])),
    order: String(obj.order.id),
    merchant_order_id: obj.order.merchant_order_id,
    "source_data.pan": obj.source_data.pan,
    "source_data.sub_type": obj.source_data.sub_type,
    "source_data.type": obj.source_data.type,
    "data.message": obj.data.message,
  };
  for (const [k, v] of Object.entries(flat)) url.searchParams.set(k, v);
  url.searchParams.set("hmac", hmacOf(obj));
  return url.toString();
}

const readBody = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => ok(b)); });
const send = (res, status, body, type = "application/json") => {
  res.writeHead(status, { "Content-Type": type });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname === "/health") return send(res, 200, { ok: true });

    // Create intention, as POST https://accept.paymob.com/v1/intention/
    if (req.method === "POST" && url.pathname === "/v1/intention/") {
      if (req.headers.authorization !== `Token ${SECRET_KEY}`) return send(res, 401, { detail: "Invalid token" });
      const body = JSON.parse(await readBody(req));
      const itemsTotal = body.items.reduce((n, i) => n + i.amount * i.quantity, 0);
      if (itemsTotal !== body.amount) return send(res, 400, { detail: "items total must equal amount" });
      if (!body.billing_data?.phone_number) return send(res, 400, { detail: "phone_number is required" });
      if (body.billing_data.first_name === "Gateway" && body.billing_data.last_name === "Down") return send(res, 503, { detail: "down" });
      const clientSecret = `egy_csk_test_${randomBytes(12).toString("hex")}`;
      const intention = { id: `pi_test_${randomBytes(6).toString("hex")}`, orderId: nextId++, body };
      intentions.set(clientSecret, intention);
      return send(res, 201, { id: intention.id, intention_order_id: intention.orderId, client_secret: clientSecret, special_reference: body.special_reference });
    }

    // Refund, as POST https://accept.paymob.com/api/acceptance/void_refund/refund. A transaction
    // named "refuse-once-…" is refused the first time, and "down-…" gets no clear answer.
    if (req.method === "POST" && url.pathname === "/api/acceptance/void_refund/refund") {
      if (req.headers.authorization !== `Token ${SECRET_KEY}`) return send(res, 401, { detail: "Invalid token" });
      const { transaction_id: id, amount_cents: amount } = JSON.parse(await readBody(req));
      const tries = (refunds.get(id) ?? []).concat(amount);
      refunds.set(id, tries);
      if (String(id).startsWith("down-")) return send(res, 503, { detail: "down" });
      if (String(id).startsWith("refuse-once-") && tries.length === 1) return send(res, 400, { message: "Insufficient balance" });
      return send(res, 201, { id: nextId++, success: true, pending: false, amount_cents: amount, is_refund: true });
    }
    // For tests: the amounts asked back for one transaction.
    if (req.method === "GET" && url.pathname === "/test/refunds") return send(res, 200, refunds.get(url.searchParams.get("id")) ?? []);

    // The hosted payment page: https://eg.checkout.paymob.com/?publicKey=…&clientSecret=…
    if (req.method === "GET" && url.pathname === "/") {
      const cs = url.searchParams.get("clientSecret");
      const intention = intentions.get(cs);
      if (!intention || url.searchParams.get("publicKey") !== "egy_pk_test") return send(res, 404, "Unknown payment", "text/plain");
      const amount = (intention.body.amount / 100).toLocaleString("en-US");
      const link = (result, label, server = true) =>
        `<p><a href="/pay?clientSecret=${cs}&result=${result}&server=${server ? 1 : 0}">${label}</a></p>`;
      return send(
        res,
        200,
        `<!doctype html><title>Fake Paymob</title><h1>Fake Paymob checkout</h1><p data-testid="amount">${amount} EGP</p>` +
          link("paid", "Pay") + link("paid", "Pay (redirect only)", false) + link("failed", "Decline") + link("pending", "Pay later (pending)", false) +
          `<p><a href="${new URL("/en/checkout/review", intention.body.redirection_url)}">Back to the store</a></p>`,
        "text/html",
      );
    }

    // The shopper's result: optional server callback first (as Paymob does), then the redirect.
    if (req.method === "GET" && url.pathname === "/pay") {
      const intention = intentions.get(url.searchParams.get("clientSecret"));
      if (!intention) return send(res, 404, "Unknown payment", "text/plain");
      const result = url.searchParams.get("result");
      const obj = url.searchParams.get("server") === "1" ? (await notify(intention, result)).obj : transaction(intention, result);
      res.writeHead(302, { Location: redirectUrl(intention, obj) });
      return res.end();
    }

    // For tests: Paymob confirms a payment later, with only the server callback.
    if (req.method === "POST" && url.pathname === "/test/notify") {
      const { reference, result, amount } = JSON.parse(await readBody(req));
      const intention = [...intentions.values()].find((i) => i.body.special_reference === reference);
      if (!intention) return send(res, 404, { error: "unknown reference" });
      return send(res, 200, await notify(intention, result, amount));
    }

    send(res, 404, { error: "not found" });
  } catch (e) {
    send(res, 500, { error: String(e) });
  }
}).listen(PORT, () => console.log(`fake Paymob on http://localhost:${PORT}`));
