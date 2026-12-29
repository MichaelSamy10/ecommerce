import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

// J-07 Check out with card (FR-015, FR-016, FR-017; S-09, S-10, S-11). Card payments go to a fake
// Paymob (e2e/fake-paymob.mjs) that signs its callbacks the way Paymob does. Uses the seed data:
// the pleated chiffon dress is 1,350 EGP with 4 of each size, the belted midi dress 1,150 EGP;
// Giza delivers for 60 EGP. Neither has sample sales, so these orders can't change the home page's
// Best sellers. Each test buys its own size, and deletes its orders and gives back the stock it
// held when it ends.

const FAKE_PAYMOB = "http://localhost:3199";

const sql = async (query: string, params: unknown[] = []) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
};

const reserved = async (slug: string, size: string) =>
  Number(
    (
      await sql(
        `SELECT v.stock_reserved FROM variants v JOIN products p ON p.id = v.product_id WHERE p.slug = $1 AND v.size = $2`,
        [slug, size],
      )
    )[0].stock_reserved,
  );

type OrderRow = { id: number; number: number; status: string; payment_status: string; payment_method: string; access_token: string };
const ordersFor = (email: string) =>
  sql(
    "SELECT id, number, status, payment_status, payment_method, access_token FROM orders WHERE email = $1 ORDER BY id",
    [email],
  ) as Promise<OrderRow[]>;
const paymentsFor = (orderId: number) =>
  sql("SELECT reference, status, gateway_ref, checkout_url FROM payments WHERE order_id = $1", [orderId]);

// Stock is given back only for orders still holding it (cancelled ones already gave theirs back).
async function removeOrders(email: string) {
  for (const order of await ordersFor(email)) {
    if (order.status !== "cancelled") {
      const items = await sql("SELECT variant_id, quantity FROM order_items WHERE order_id = $1", [order.id]);
      for (const item of items)
        await sql("UPDATE variants SET stock_reserved = stock_reserved - $2 WHERE id = $1", [item.variant_id, item.quantity]);
    }
    await sql("DELETE FROM orders WHERE id = $1", [order.id]);
  }
}

const emails: string[] = [];
function newEmail(name: string) {
  const email = `j07-${name}-${Date.now()}@example.com`;
  emails.push(email);
  return email;
}
test.afterEach(async () => {
  while (emails.length) await removeOrders(emails.pop()!);
});

async function toReview(page: Page, opts: { slug: string; size: string; email: string; name?: string }) {
  await page.goto(`/en/p/${opts.slug}`);
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: opts.size, exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
  await page.goto("/en/checkout");
  await page.getByLabel("Full name").fill(opts.name ?? "Omar Hassan");
  await page.getByLabel("Mobile number").fill("01112345678");
  await page.getByLabel("Email").fill(opts.email);
  await page.getByLabel("Governorate").selectOption("giza");
  await page.getByLabel("City or area").fill("Dokki");
  await page.getByLabel("Street").fill("5 Nile St");
  await page.getByLabel("Building").fill("9");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page).toHaveURL(/\/en\/checkout\/review$/);
}

async function payByCard(page: Page) {
  await page.getByRole("radio", { name: /Card/ }).check();
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page).toHaveURL(new RegExp(`^${FAKE_PAYMOB}/\\?publicKey=egy_pk_test&clientSecret=`));
}

const heading = (page: Page) => page.getByTestId("confirmation-heading");

test("a guest pays by card on the payment page and gets a paid order", async ({ page }) => {
  const email = newEmail("paid");
  const before = await reserved("pleated-chiffon-dress", "XS");
  await toReview(page, { slug: "pleated-chiffon-dress", size: "XS", email });

  // Both methods are offered; the button follows the choice.
  await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
  await expect(page.getByRole("button", { name: "Place order" })).toBeVisible();
  await payByCard(page);

  // On the payment page the order is held as Payment pending, with its unit reserved.
  await expect(page.getByTestId("amount")).toHaveText("1,410 EGP");
  let [order] = await ordersFor(email);
  expect(order).toMatchObject({ status: "payment_pending", payment_status: "pending", payment_method: "card" });
  expect(await reserved("pleated-chiffon-dress", "XS")).toBe(before + 1);

  // Paymob notifies the store, then sends the shopper back.
  await page.getByRole("link", { name: "Pay", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/checkout\/confirmation\?order=/);
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");
  await expect(page.getByTestId("order-number")).toHaveText(`#${order.number}`);
  await expect(page.getByText("Paid by card")).toBeVisible();

  [order] = await ordersFor(email);
  expect(order).toMatchObject({ status: "placed", payment_status: "paid" });
  const [payment] = await paymentsFor(order.id);
  expect(payment.status).toBe("succeeded");
  expect(payment.gateway_ref).toMatch(/^\d+$/);
  expect(await reserved("pleated-chiffon-dress", "XS")).toBe(before + 1);

  // The cart was emptied once the payment went through.
  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
});

test("the return from the payment page is enough, and a repeated callback changes nothing", async ({ page, request }) => {
  const email = newEmail("redirect");
  await toReview(page, { slug: "pleated-chiffon-dress", size: "S", email });
  await payByCard(page);

  // No server callback this time: only the shopper's signed redirect.
  await page.getByRole("link", { name: "Pay (redirect only)" }).click();
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");
  const [order] = await ordersFor(email);
  expect(order).toMatchObject({ status: "placed", payment_status: "paid" });

  // Paymob's server callback arriving afterwards finds the order already paid.
  const [{ reference }] = await paymentsFor(order.id);
  const res = await request.post(`${FAKE_PAYMOB}/test/notify`, { data: { reference, result: "paid" } });
  expect((await res.json()).status).toBe(200);
  const events = await sql("SELECT to_status FROM order_events WHERE order_id = $1 ORDER BY id", [order.id]);
  expect(events.map((e) => e.to_status)).toEqual(["payment_pending", "placed"]);
});

test("a declined card returns to the review page with the cart kept, then cash on delivery works", async ({ page }) => {
  const email = newEmail("declined");
  const before = await reserved("pleated-chiffon-dress", "M");
  await toReview(page, { slug: "pleated-chiffon-dress", size: "M", email });
  await payByCard(page);
  await page.getByRole("link", { name: "Decline" }).click();

  await expect(page).toHaveURL(/\/en\/checkout\/review\?payment=failed$/);
  await expect(page.getByRole("alert").filter({ hasText: "Payment didn’t go through. You were not charged." })).toBeVisible();
  await expect(page.getByText("Your cart is saved. Try again, or choose cash on delivery.")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Card/ })).toBeChecked();
  await expect(page.getByRole("main")).toContainText("Pink · M · ×1");

  // The failed order is cancelled and its unit is free again.
  let orders = await ordersFor(email);
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({ status: "cancelled", payment_status: "failed" });
  expect(await reserved("pleated-chiffon-dress", "M")).toBe(before);

  // Switching to cash on delivery places the order from the same cart.
  await page.getByRole("radio", { name: /Cash on delivery/ }).check();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");
  orders = await ordersFor(email);
  expect(orders.map((o) => [o.status, o.payment_method])).toEqual([
    ["cancelled", "card"],
    ["placed", "cod"],
  ]);
  expect(await reserved("pleated-chiffon-dress", "M")).toBe(before + 1);
});

test("a payment still being confirmed shows Confirming, and updates once Paymob confirms", async ({ page, request }) => {
  const email = newEmail("pending");
  await toReview(page, { slug: "pleated-chiffon-dress", size: "L", email });
  await payByCard(page);
  await page.getByRole("link", { name: "Pay later (pending)" }).click();

  await expect(heading(page)).toHaveText("Confirming your payment");
  await expect(page.getByText("Payment pending")).toBeVisible();
  const [order] = await ordersFor(email);
  expect(order.status).toBe("payment_pending");

  // Paymob confirms a little later; the page checks every 5 seconds.
  const [{ reference }] = await paymentsFor(order.id);
  await request.post(`${FAKE_PAYMOB}/test/notify`, { data: { reference, result: "paid" } });
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order", { timeout: 15_000 });
  await expect(page.getByText("Paid by card")).toBeVisible();
});

test("going Back from the payment page reuses the same payment; unpaid orders expire after 15 minutes", async ({ page }) => {
  const email = newEmail("expire");
  const before = await reserved("pleated-chiffon-dress", "XL");
  await toReview(page, { slug: "pleated-chiffon-dress", size: "XL", email });
  await payByCard(page);
  const first = page.url();

  await page.goBack();
  await expect(page).toHaveURL(/\/en\/checkout\/review$/);
  await expect(page.getByRole("radio", { name: /Card/ })).toBeChecked();
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page).toHaveURL(first);
  const orders = await ordersFor(email);
  expect(orders).toHaveLength(1);
  expect(await reserved("pleated-chiffon-dress", "XL")).toBe(before + 1);

  // Fifteen minutes later, nothing has come back from Paymob: the order is cancelled.
  await sql("UPDATE orders SET payment_expires_at = (now() AT TIME ZONE 'utc') - interval '1 minute' WHERE id = $1", [orders[0].id]);
  await page.goto(`/en/checkout/confirmation?order=${orders[0].access_token}`);
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  const [order] = await ordersFor(email);
  expect(order).toMatchObject({ status: "cancelled", payment_status: "failed" });
  expect(await reserved("pleated-chiffon-dress", "XL")).toBe(before);
});

test("if the payment page can't be opened, the order is undone and nothing is charged", async ({ page }) => {
  const email = newEmail("down");
  const before = await reserved("belted-midi-dress", "M");
  // The fake Paymob refuses payments for this name, as if the gateway were down.
  await toReview(page, { slug: "belted-midi-dress", size: "M", email, name: "Gateway Down" });
  await page.getByRole("radio", { name: /Card/ }).check();
  await page.getByRole("button", { name: "Pay now" }).click();

  await expect(page.getByText("We couldn’t open the payment page. Nothing was charged. Try again in a moment.")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/checkout\/review$/);
  const [order] = await ordersFor(email);
  expect(order).toMatchObject({ status: "cancelled", payment_status: "failed" });
  expect(await reserved("belted-midi-dress", "M")).toBe(before);
});

test("callbacks without Paymob's signature are ignored", async ({ request }) => {
  const forged = { type: "TRANSACTION", obj: { id: 1, amount_cents: 141000, success: true, pending: false, order: { id: 1, merchant_order_id: "DW-1-x" } } };
  const post = await request.post("/api/payments/paymob?hmac=deadbeef", { data: forged });
  expect(post.status()).toBe(401);

  const get = await request.get("/api/payments/paymob/return?success=true&merchant_order_id=DW-1-x&hmac=deadbeef", { maxRedirects: 0 });
  expect(get.status()).toBe(303);
  expect(get.headers().location).toMatch(/\/cart$/);
});

test("a paid result can't be reused to pay for another order", async ({ page, browser, request }) => {
  // The first order is really paid. Keep the signed link the shopper came back with.
  let paidLink = "";
  page.on("request", (r) => {
    if (r.url().includes("/api/payments/paymob/return")) paidLink = r.url();
  });
  await toReview(page, { slug: "belted-midi-dress", size: "S", email: newEmail("reuse-paid") });
  await payByCard(page);
  await page.getByRole("link", { name: "Pay (redirect only)" }).click();
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");

  // A second order for the same total, not paid.
  const other = await browser.newContext();
  const page2 = await other.newPage();
  const email = newEmail("reuse-unpaid");
  await toReview(page2, { slug: "belted-midi-dress", size: "L", email });
  await payByCard(page2);
  await other.close();
  const [order] = await ordersFor(email);
  const [{ reference }] = await paymentsFor(order.id);

  // Paymob's signature doesn't cover our reference, so the changed link still has a valid one.
  const link = new URL(paidLink);
  link.searchParams.set("merchant_order_id", reference);
  const res = await request.get(link.toString(), { maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers().location).toMatch(/\/cart$/);
  expect((await ordersFor(email))[0]).toMatchObject({ status: "payment_pending", payment_status: "pending" });

  // Its own payment still goes through.
  await request.post(`${FAKE_PAYMOB}/test/notify`, { data: { reference, result: "paid" } });
  expect((await ordersFor(email))[0]).toMatchObject({ status: "placed", payment_status: "paid" });
});

test("a card declined and then accepted on the same payment page places the order", async ({ page, request }) => {
  const email = newEmail("retry");
  const before = await reserved("belted-midi-dress", "XS");
  await toReview(page, { slug: "belted-midi-dress", size: "XS", email });
  await payByCard(page);
  const [{ id, access_token }] = await ordersFor(email);
  const [{ reference }] = await paymentsFor(id);
  const notify = (result: string) => request.post(`${FAKE_PAYMOB}/test/notify`, { data: { reference, result } });

  await notify("failed");
  expect((await ordersFor(email))[0]).toMatchObject({ status: "cancelled", payment_status: "failed" });
  expect(await reserved("belted-midi-dress", "XS")).toBe(before);

  await notify("paid");
  expect((await ordersFor(email))[0]).toMatchObject({ status: "placed", payment_status: "paid" });
  expect(await reserved("belted-midi-dress", "XS")).toBe(before + 1);
  await page.goto(`/en/checkout/confirmation?order=${access_token}`);
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");
});

test("a declined card accepted after switching to cash on delivery is refunded, not ordered twice", async ({ page, request }) => {
  const email = newEmail("retry-cod");
  const before = await reserved("belted-midi-dress", "XL");
  await toReview(page, { slug: "belted-midi-dress", size: "XL", email });
  await payByCard(page);
  const [{ id, access_token }] = await ordersFor(email);
  const [{ reference }] = await paymentsFor(id);
  await page.getByRole("link", { name: "Decline" }).click();
  await page.getByRole("radio", { name: /Cash on delivery/ }).check();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");

  await request.post(`${FAKE_PAYMOB}/test/notify`, { data: { reference, result: "paid" } });
  expect((await ordersFor(email)).map((o) => [o.status, o.payment_status])).toEqual([
    ["cancelled", "paid"],
    ["placed", "pending"],
  ]);
  expect(await reserved("belted-midi-dress", "XL")).toBe(before + 1);
  await page.goto(`/en/checkout/confirmation?order=${access_token}`);
  await expect(heading(page)).toHaveText("This order was cancelled");
  await expect(page.getByText(/We’ll refund it to your card/)).toBeVisible();
});

test("a payment of the wrong amount never places the order, and the shopper is told of the refund", async ({ page, request }) => {
  const email = newEmail("amount");
  const before = await reserved("wide-cotton-trousers", "XS");
  await toReview(page, { slug: "wide-cotton-trousers", size: "XS", email });
  await payByCard(page);
  const [{ id, access_token }] = await ordersFor(email);
  const [{ reference }] = await paymentsFor(id);
  await request.post(`${FAKE_PAYMOB}/test/notify`, { data: { reference, result: "paid", amount: 100 } });

  expect((await ordersFor(email))[0]).toMatchObject({ status: "cancelled", payment_status: "paid" });
  expect(await reserved("wide-cotton-trousers", "XS")).toBe(before);
  const events = await sql("SELECT note FROM order_events WHERE order_id = $1 ORDER BY id DESC LIMIT 1", [id]);
  expect(events[0].note).toMatch(/100 piastres instead of \d+ · refund needed/);
  await page.goto(`/en/checkout/confirmation?order=${access_token}`);
  await expect(page.getByText(/We’ll refund it to your card/)).toBeVisible();
});

test("items added while paying stay in the cart, and an old return link leaves a newer cart alone", async ({ page, context }) => {
  let returnLink = "";
  page.on("request", (r) => {
    if (r.url().includes("/api/payments/paymob/return")) returnLink = r.url();
  });
  await toReview(page, { slug: "belted-midi-dress", size: "S", email: newEmail("added") });
  await payByCard(page);

  // In another tab, one more of the same size and a different size go into the cart.
  const tab = await context.newPage();
  for (const size of ["S", "L"]) {
    await tab.goto("/en/p/belted-midi-dress");
    await tab.getByRole("group", { name: "Size" }).getByRole("button", { name: size, exact: true }).click();
    await tab.getByRole("button", { name: "Add to cart" }).click();
    await expect(tab.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
  }
  await page.getByRole("link", { name: "Pay", exact: true }).click();
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");

  const cartLink = page.getByRole("banner").getByRole("link", { name: /^Cart/ }).last();
  await expect(cartLink).toHaveAccessibleName("Cart, 2 items");
  await page.goto(returnLink);
  await expect(heading(page)).toHaveText("Thank you, we’ve got your order");
  await expect(cartLink).toHaveAccessibleName("Cart, 2 items");
});
