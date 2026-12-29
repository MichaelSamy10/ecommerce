import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, newProduct, newUser, removeOrder, removeUser, signIn, sql, statusOf, stockOf, toast, type TestOrder, type TestUser } from "./helpers";

// J-20 Process an order (FR-030, FR-035; S-31, S-32). Orders are made by the tests in the database.
// Refunds go to the fake Paymob: "refuse-once-…" is refused the first time, "down-…" gets no answer.

const FAKE_PAYMOB = "http://localhost:3199";
let admin: TestUser;
let orders: TestOrder[] = [];
/** Each test sells its own product, so tests running at the same time don't change its stock. */
let product = { name: "", slug: "" };
test.beforeEach(async ({ page }) => {
  admin = await newUser("j20", "admin");
  orders = [];
  const name = `Tee j20 ${Math.random().toString(36).slice(2, 8)}`;
  product = { name, slug: (await newProduct(name)).slug };
  await signIn(page, admin.email);
});
test.afterEach(async () => {
  for (const o of orders) await removeOrder(o);
  await sql("DELETE FROM products WHERE name_en = $1", [product.name]);
  await removeUser(admin);
});
const make = async (o: Parameters<typeof newOrder>[0] = {}) => {
  const order = await newOrder({ slug: product.slug, ...o });
  orders.push(order);
  return order;
};
const open = (page: Page, o: TestOrder) => page.goto(`/en/admin/orders/${o.number}`);
const text = (page: Page, t: string | RegExp) => page.getByText(t).filter({ visible: true }).first();
const search = async (page: Page, q: string) => {
  await input(page, "Search by order number, name or mobile").fill(q);
  await button(page, "Search").click();
};
const row = (page: Page, o: TestOrder) => page.getByRole("row").filter({ hasText: `#${o.number}` }).filter({ visible: true });

test("a cash order goes from Placed to Delivered, one step at a time", async ({ page }) => {
  test.setTimeout(60_000);
  const order = await make({ quantity: 2 });
  const before = await stockOf(order.variantId);
  await page.goto("/en/admin/orders?status=placed");
  await search(page, String(order.number));
  await row(page, order).getByRole("link").click();

  await expect(text(page, "Call the customer to confirm the order first.")).toBeVisible();
  await expect(page.getByRole("link", { name: order.mobile }).filter({ visible: true })).toHaveAttribute("href", `tel:${order.mobile}`);
  await expect(button(page, "Mark shipped")).toHaveCount(0);
  await expect(button(page, "Mark delivered")).toHaveCount(0);
  await button(page, "Confirm").click();
  await expect(toast(page)).toHaveText("Order confirmed");
  await expect.poll(() => statusOf(order)).toBe("confirmed");

  await button(page, "Mark shipped").click();
  await expect(text(page, "Enter the courier’s tracking number")).toBeVisible();
  await input(page, "Tracking number").fill("BOSTA-123");
  await button(page, "Mark shipped").click();
  await expect(toast(page)).toHaveText("Order marked shipped");
  const after = await stockOf(order.variantId);
  expect(after).toEqual({ onHand: before.onHand - 2, reserved: before.reserved - 2 });

  await button(page, "Mark delivered").click();
  await expect(toast(page)).toHaveText("Order marked delivered");
  await expect(button(page, "Cancel order")).toHaveCount(0);
  await button(page, "Cash collected").click();
  await expect(toast(page)).toHaveText("Cash marked collected");
  const [saved] = await sql("SELECT status, courier_tracking_no, cod_collected, payment_status, delivered_at IS NOT NULL AS dated FROM orders WHERE id = $1", [order.id]);
  expect(saved).toEqual({ status: "delivered", courier_tracking_no: "BOSTA-123", cod_collected: true, payment_status: "paid", dated: true });
  // Each step is in the history with who did it.
  await expect(page.getByTestId("history").filter({ visible: true }).getByText(/Mariam Ahmed/)).toHaveCount(4);

  // The shopper sees the tracking number and can return items.
  await page.goto(`/en/order?key=${order.token}`);
  await expect(text(page, "BOSTA-123")).toBeVisible();
  await expect(text(page, /You can return items until/)).toBeVisible();
});

test("a step already done in another window is refused, and the page shows how it is", async ({ page }) => {
  const order = await make();
  await open(page, order);
  await expect(button(page, "Confirm")).toBeVisible();
  await sql("UPDATE orders SET status = 'confirmed' WHERE id = $1", [order.id]);
  await button(page, "Confirm").click();
  await expect(button(page, "Mark shipped")).toBeVisible();
  expect(await statusOf(order)).toBe("confirmed");
});

test("the store cancels a card order; a refused refund is sent again", async ({ page, request }) => {
  const order = await make({ payment: "card", status: "shipped", gatewayRef: "refuse-once-" });
  const before = await stockOf(order.variantId);
  await open(page, order);
  await button(page, "Cancel order").click();
  const ask = page.getByRole("dialog", { name: "Cancel this order?" });
  await ask.getByRole("button", { name: "Cancel order" }).click();
  await expect(ask.getByText("Fill in this field").or(ask.getByRole("alert").filter({ hasText: /.+/ })).first()).toBeVisible();
  await ask.getByLabel("Reason").selectOption({ label: "Customer refused the delivery" });
  await ask.getByLabel(/Internal note/).fill("Back with the courier on Sunday");
  await ask.getByRole("button", { name: "Cancel order" }).click();
  await expect(toast(page)).toHaveText("Order cancelled, but the refund didn’t go through");
  // It had left the shelf: its unit is counted back in.
  expect((await stockOf(order.variantId)).onHand).toBe(before.onHand + 1);
  await expect(text(page, "Back with the courier on Sunday")).toBeVisible();

  await expect(text(page, /still has to be refunded to the card/)).toBeVisible();
  await button(page, "Send the refund").click();
  await expect(toast(page)).toHaveText("Refunded to the card");
  await expect(page.getByText(/still has to be refunded/).filter({ visible: true })).toHaveCount(0);
  expect(await (await request.get(`${FAKE_PAYMOB}/test/refunds?id=${order.gatewayRef}`)).json()).toEqual([order.total, order.total]);
  const [{ payment_status }] = await sql("SELECT payment_status FROM orders WHERE id = $1", [order.id]);
  expect(payment_status).toBe("refunded");
});

test("a refund without a clear answer is settled by the admin, never sent twice by itself", async ({ page, request }) => {
  const order = await make({ payment: "card", gatewayRef: "down-" });
  await open(page, order);
  await button(page, "Cancel order").click();
  const ask = page.getByRole("dialog", { name: "Cancel this order?" });
  await ask.getByLabel("Reason").selectOption({ label: "Out of stock" });
  await ask.getByRole("button", { name: "Cancel order" }).click();
  await expect(text(page, /Paymob gave no clear answer/)).toBeVisible();
  await expect(button(page, "Send the refund")).toHaveCount(0);
  await button(page, "No, it wasn’t").click();
  await expect(button(page, "Send the refund")).toBeVisible();
  await button(page, "Send the refund").click();
  await expect(button(page, "Yes, it was refunded")).toBeVisible();
  await button(page, "Yes, it was refunded").click();
  await expect(toast(page)).toHaveText("Refunded to the card");
  expect(await (await request.get(`${FAKE_PAYMOB}/test/refunds?id=${order.gatewayRef}`)).json()).toHaveLength(2);
  const [{ payment_status }] = await sql("SELECT payment_status FROM orders WHERE id = $1", [order.id]);
  expect(payment_status).toBe("refunded");
});

test("orders are found by number, name and mobile, in their tab and by date", async ({ page }) => {
  const [first, second] = [await make(), await make()];
  await page.goto("/en/admin/orders");
  await search(page, first.mobile);
  await expect(row(page, first)).toBeVisible();
  await expect(row(page, second)).toHaveCount(0);
  await page.getByRole("navigation", { name: "Status" }).getByRole("link", { name: /Shipped/ }).click();
  await expect(text(page, "No orders here")).toBeVisible();

  // Placed orders: the oldest first.
  await page.goto("/en/admin/orders?status=placed&q=omar+hassan");
  const numbers = (await page.getByRole("row").getByRole("link").allTextContents()).map((n) => Number(n.replace("#", "")));
  expect(numbers).toEqual([...numbers].sort((a, b) => a - b));

  await page.goto(`/en/admin/orders?q=${first.number}`);
  await expect(row(page, first)).toBeVisible();
  await input(page, "To").fill("2020-01-01");
  await expect(text(page, "No orders here")).toBeVisible();
});

test("the packing slip is in Arabic with the cash to collect; notes stay inside", async ({ page }) => {
  const cash = await make();
  await open(page, cash);
  await input(page, "Internal note (customers never see it)").fill("Call after 5 pm");
  await button(page, "Add note").click();
  await expect(page.getByTestId("history").filter({ visible: true })).toContainText("Call after 5 pm");
  await page.getByRole("link", { name: "Packing slip" }).click();
  const slip = page.getByTestId("slip").filter({ visible: true });
  await expect(slip).toContainText("المطلوب تحصيله نقدًا عند التسليم");
  await expect(slip).toContainText((cash.total / 100).toLocaleString("en-US"));
  await expect(slip).toContainText("الجيزة");
  await expect(slip).not.toContainText("Call after 5 pm");
  await expect(button(page, "Print")).toBeVisible();

  const card = await make({ payment: "card" });
  await page.goto(`/en/admin/orders/${card.number}/slip`);
  await expect(slip).toContainText("مدفوع بالكامل");
  await page.goto(`/en/order?key=${cash.token}`);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Call after 5 pm")).toHaveCount(0);
});
