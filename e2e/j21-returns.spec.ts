import { createCipheriv, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, newProduct, newUser, removeOrder, removeUser, signIn, sql, stockOf, toast, type TestOrder, type TestUser } from "./helpers";

// J-21 Handle a return (FR-031; S-33). Orders and returns are made by the tests in the database.
// Card refunds go to the fake Paymob: "refuse-once-…" is refused the first time, "down-…" gets no answer.

let admin: TestUser;
let orders: TestOrder[] = [];
let product = { name: "", slug: "" };
test.beforeEach(async ({ page }) => {
  admin = await newUser("j21", "admin");
  orders = [];
  const name = `Tee j21 ${Math.random().toString(36).slice(2, 8)}`;
  product = { name, slug: (await newProduct(name)).slug };
  await signIn(page, admin.email);
});
test.afterEach(async () => {
  for (const o of orders) await removeOrder(o);
  await sql("DELETE FROM products WHERE name_en = $1", [product.name]);
  await removeUser(admin);
});

/** As the site stores refund accounts (src/server/secret-box.ts). */
function seal(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.alloc(32, "test") /* the test server's DATA_KEY (playwright.config.ts) */, iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

type ReturnOptions = { status?: "requested" | "approved" | "received"; method?: "card" | "bank" | "wallet"; quantity?: number };

/** A delivered order of this test's product with a return asked for, as J-14 makes them. */
async function newReturn(o: Omit<NonNullable<Parameters<typeof newOrder>[0]>, "status"> & ReturnOptions = {}) {
  const { status = "requested", method = o.payment === "card" ? "card" : "wallet", quantity = 1, ...order } = o;
  const made = await newOrder({ slug: product.slug, status: "delivered", quantity: 2, ...order });
  orders.push(made);
  const [item] = await sql("SELECT id, unit_price FROM order_items WHERE order_id = $1", [made.id]);
  const [{ id }] = await sql(
    `INSERT INTO return_requests (order_id, status, reason, comment, refund_method, refund_account, updated_at)
     VALUES ($1, $2::"ReturnStatus", 'wrong_size', 'Too small', $3::"RefundMethod", $4, now()) RETURNING id`,
    [made.id, status, method, method === "card" ? null : seal(method === "bank" ? "EG380019000500000000263180002" : "01098765432")],
  );
  await sql("INSERT INTO return_items (return_id, order_item_id, quantity) VALUES ($1, $2, $3)", [id, item.id, quantity]);
  return { id: id as number, order: made, amount: (item.unit_price as number) * quantity };
}
const returnOf = async (id: number) => (await sql("SELECT * FROM return_requests WHERE id = $1", [id]))[0];
const open = (page: Page, id: number) => page.goto(`/en/admin/returns/${id}`);
const text = (page: Page, t: string | RegExp) => page.getByText(t).filter({ visible: true }).first();

test("a cash return is approved, received with its items back in stock, and refunded by wallet", async ({ page }) => {
  test.setTimeout(60_000);
  const r = await newReturn({ quantity: 2 });
  const before = await stockOf(r.order.variantId);

  // Found from the dashboard, under Requested.
  await page.goto("/en/admin");
  await page.getByRole("link", { name: /Returns to review/ }).click();
  await expect(page).toHaveURL(/\/en\/admin\/returns\?status=requested/);
  await input(page, "Search by order number, name or mobile").fill(String(r.order.number));
  await button(page, "Search").click();
  await page.getByRole("row").filter({ hasText: `#${r.order.number}` }).getByRole("link", { name: `R-${r.id}` }).click();

  await expect(text(page, "Too small")).toBeVisible();
  await expect(text(page, "01098765432")).toBeVisible();
  await page.getByLabel(/^Note to the customer/).filter({ visible: true }).fill("The courier will call you on Sunday");
  await button(page, "Approve").click();
  await expect(toast(page)).toHaveText("Return approved. The customer got an email.");
  await expect.poll(async () => (await returnOf(r.id)).status).toBe("approved");

  await expect(page.getByRole("checkbox")).toBeChecked();
  await button(page, "Mark received").click();
  await expect(toast(page)).toHaveText("Marked received");
  await expect.poll(async () => (await returnOf(r.id)).status).toBe("received");
  expect((await stockOf(r.order.variantId)).onHand).toBe(before.onHand + 2);
  await expect(text(page, "Back on sale")).toBeVisible();

  await button(page, "Mark refunded").click();
  await expect(text(page, "Enter the transfer’s reference")).toBeVisible();
  await input(page, "Reference").fill("INSTAPAY-778");
  await button(page, "Mark refunded").click();
  await expect(toast(page)).toHaveText("Refunded. The customer got an email.");
  const done = await returnOf(r.id);
  expect(done).toMatchObject({ status: "refunded", refund_reference: "INSTAPAY-778", refund_amount: r.amount });

  // The order's history says who did what, and the customer sees it on their order page.
  await page.goto(`/en/admin/orders/${r.order.number}`);
  await expect(page.getByTestId("history")).toContainText(`return #${r.id} refunded · INSTAPAY-778`);
  await expect(page.getByRole("link", { name: `R-${r.id}` })).toBeVisible();
  await page.goto(`/en/order?key=${r.order.token}`);
  await expect(text(page, /We’ve refunded/)).toBeVisible();
  await expect(text(page, "The courier will call you on Sunday")).toBeVisible();
});

test("a return can be turned down only with a note, which the customer sees", async ({ page }) => {
  const r = await newReturn();
  await open(page, r.id);
  await button(page, "Reject").click();
  await button(page, "Reject return").click();
  await expect(text(page, "Write a note that tells the customer why")).toBeVisible();
  await input(page, "Note to the customer").last().fill("The tags were removed");
  await button(page, "Reject return").click();
  await expect(toast(page)).toHaveText("Return rejected. The customer got an email.");
  await expect.poll(async () => (await returnOf(r.id)).status).toBe("rejected");
  await page.goto(`/en/order?key=${r.order.token}`);
  await expect(text(page, "The tags were removed")).toBeVisible();
});

test("items that aren't ticked stay out of stock", async ({ page }) => {
  const r = await newReturn({ status: "approved" });
  const before = await stockOf(r.order.variantId);
  await open(page, r.id);
  await page.getByRole("checkbox").uncheck();
  await button(page, "Mark received").click();
  await expect(toast(page)).toHaveText("Marked received");
  expect((await stockOf(r.order.variantId)).onHand).toBe(before.onHand);
});

test("a card refund refused by Paymob keeps the return Received, and a retry refunds it", async ({ page }) => {
  const r = await newReturn({ payment: "card", gatewayRef: "refuse-once-", status: "received" });
  await open(page, r.id);
  const refund = button(page, `Refund ${r.amount / 100} EGP to the card`);
  await refund.click();
  await expect(text(page, /Paymob refused the (last )?refund/)).toBeVisible();
  expect((await returnOf(r.id)).status).toBe("received");
  await refund.click();
  await expect(toast(page)).toHaveText("Refunded. The customer got an email.");
  await expect.poll(async () => (await returnOf(r.id)).status).toBe("refunded");
  const [{ refunded }] = await sql("SELECT sum(amount)::int AS refunded FROM payments WHERE order_id = $1 AND type = 'refund' AND status = 'succeeded'", [r.order.id]);
  expect(refunded).toBe(r.amount);
});

test("a card refund without a clear answer is settled on the order page, which closes the return", async ({ page }) => {
  const r = await newReturn({ payment: "card", gatewayRef: "down-", status: "received" });
  await open(page, r.id);
  await button(page, `Refund ${r.amount / 100} EGP to the card`).click();
  await expect(text(page, "A refund for this return got no clear answer from Paymob. Check it on the order’s page before doing anything else.")).toBeVisible();
  await page.reload();
  // Nothing can be sent again from here until it is settled.
  await expect(button(page, `Refund ${r.amount / 100} EGP to the card`)).toHaveCount(0);
  await page.getByRole("link", { name: "Open the order" }).click();
  await button(page, "Yes, it was refunded").click();
  await expect.poll(async () => (await returnOf(r.id)).status).toBe("refunded");
});
