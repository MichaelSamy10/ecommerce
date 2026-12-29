import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

// J-06 Checkout with cash on delivery (FR-011..FR-014, FR-016, FR-025; S-08, S-09, S-11). Uses the seed
// data: the wide cotton trousers are 950 EGP in Khaki only; Giza delivers for 60 EGP; Aswan has no
// delivery yet. The trousers have no sample sales, so these orders can't change the home page's
// Best sellers (J-01). Each test buys its own size, so parallel tests never share stock rows, and
// each one deletes its orders and gives back the reserved stock when it ends.

const sql = async (query: string, params: unknown[] = []) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
};

const TROUSERS = "/en/p/wide-cotton-trousers";
const sku = async (size: string) =>
  (
    await sql(
      `SELECT v.id, v.stock_on_hand, v.stock_reserved FROM variants v JOIN products p ON p.id = v.product_id
       WHERE p.slug = 'wide-cotton-trousers' AND v.size = $1`,
      [size],
    )
  )[0] as { id: number; stock_on_hand: number; stock_reserved: number };

// Orders are found by the test's own email address.
const ordersFor = (email: string) =>
  sql("SELECT id, number, total, shipping_fee, status, payment_method, language FROM orders WHERE email = $1", [email]);

async function removeOrders(email: string) {
  for (const order of await ordersFor(email)) {
    const items = await sql("SELECT variant_id, quantity FROM order_items WHERE order_id = $1", [order.id]);
    for (const item of items)
      await sql("UPDATE variants SET stock_reserved = stock_reserved - $2 WHERE id = $1", [item.variant_id, item.quantity]);
    await sql("DELETE FROM orders WHERE id = $1", [order.id]);
  }
}

const emails: string[] = [];
function newEmail(name: string) {
  const email = `j06-${name}-${Date.now()}@example.com`;
  emails.push(email);
  return email;
}
test.afterEach(async () => {
  while (emails.length) await removeOrders(emails.pop()!);
});

async function addTrousers(page: Page, size: string) {
  await page.goto(TROUSERS);
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: size, exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
}

async function fillDelivery(page: Page, email: string) {
  await page.getByLabel("Full name").fill("Mariam Ahmed");
  await page.getByLabel("Mobile number").fill("01012345678");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Governorate").selectOption("giza");
  await page.getByLabel("City or area").fill("Dokki");
  await page.getByLabel("Street").fill("12 Tahrir St");
  await page.getByLabel("Building").fill("4");
  await page.getByLabel("Floor").fill("3");
}

// The previous step stays mounted but hidden after moving on, so only look at what is shown.
const total = (page: Page) => page.getByTestId("checkout-total").filter({ visible: true });
const placeOrder = (page: Page) => page.getByRole("button", { name: "Place order" });
const cartLink = (page: Page) => page.getByRole("banner").getByRole("link", { name: /^Cart/ }).last();

test("the delivery form explains mistakes and areas without delivery", async ({ page }) => {
  await addTrousers(page, "XS");
  await page.goto("/en/checkout");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checkout");

  // Continue looks disabled (aria-disabled) until the form is valid, but pressing it still shows
  // every error and focuses the first field.
  const next = page.getByRole("button", { name: "Continue to payment" });
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await next.click({ force: true });
  await expect(page.getByLabel("Full name")).toBeFocused();
  await expect(page.getByLabel("Full name")).toHaveAttribute("aria-invalid", "true");

  await page.getByLabel("Mobile number").fill("12345");
  await page.getByLabel("Email").click();
  await expect(page.getByText("Enter an 11-digit mobile number starting with 01")).toBeVisible();
  await page.getByLabel("Mobile number").fill("01012345678");
  await expect(page.getByText("Enter an 11-digit mobile number starting with 01")).toBeHidden();

  await page.getByLabel("Governorate").selectOption("aswan");
  await expect(page.getByText("We don’t deliver here yet")).toBeVisible();

  // The delivery fee joins the total as soon as a governorate is picked.
  await page.getByLabel("Governorate").selectOption("giza");
  await expect(page.getByText("We don’t deliver here yet")).toBeHidden();
  await expect(page.getByText("Delivery · Giza")).toBeVisible();
  await expect(total(page)).toHaveText("1,010 EGP");
});

test("a guest places a cash on delivery order and sees its number", async ({ page }) => {
  const email = newEmail("guest");
  const before = await sku("S");
  await addTrousers(page, "S");
  await page.goto("/en/checkout");
  await fillDelivery(page, email);
  await page.getByRole("button", { name: "Continue to payment" }).click();

  await expect(page).toHaveURL(/\/en\/checkout\/review$/);
  const main = page.getByRole("main");
  await expect(main).toContainText("Mariam Ahmed · 01012345678 · " + email);
  await expect(main).toContainText("12 Tahrir St, Building 4, Floor 3");
  await expect(main).toContainText("Khaki · S · ×1");
  await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Card/ })).toBeDisabled();
  await expect(total(page)).toHaveText("1,010 EGP");

  await placeOrder(page).click();
  await expect(page).toHaveURL(/\/en\/checkout\/confirmation\?order=[\w-]{32}$/);
  await expect(page.getByRole("heading", { name: "Thank you, we’ve got your order" })).toBeVisible();
  const [order] = await ordersFor(email);
  await expect(page.getByTestId("order-number")).toHaveText(`#${order.number}`);
  expect(order).toMatchObject({ total: 101000, shipping_fee: 6000, status: "placed", payment_method: "cod", language: "en" });
  // Numbers sit in direction isolates so they read left to right inside Arabic text.
  await expect(main).toContainText("We’ll call you on \u206601012345678\u2069 to confirm.");
  await expect(main).toContainText("Total · Cash on delivery");

  // Stock is held for the order and the cart is empty.
  expect((await sku("S")).stock_reserved).toBe(before.stock_reserved + 1);
  await expect(cartLink(page)).toHaveAccessibleName("Cart");
  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();

  // The confirmation email is written to the local .emails folder.
  const dir = path.join(process.cwd(), ".emails");
  await expect
    .poll(async () => (await readdir(dir).catch(() => [])).some((f) => f.endsWith(`order-${order.number}.txt`)))
    .toBe(true);
  const file = (await readdir(dir)).find((f) => f.endsWith(`order-${order.number}.txt`))!;
  expect(await readFile(path.join(dir, file), "utf8")).toContain(`To: ${email}`);
});

test("tapping Place order twice makes one order", async ({ page }) => {
  const email = newEmail("twice");
  await addTrousers(page, "M");
  await page.goto("/en/checkout");
  await fillDelivery(page, email);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(placeOrder(page)).toBeEnabled();

  await placeOrder(page).dblclick();
  await expect(page).toHaveURL(/confirmation\?order=/);
  await expect(page.getByTestId("order-number")).toBeVisible();
  expect(await ordersFor(email)).toHaveLength(1);
  // The review step left behind is not showing an error for the order that was made.
  await expect(page.getByText("We couldn’t place your order")).toHaveCount(0);
});

// Stock is shared with other tests and cached on product pages, so instead of selling the size out
// this test asks for one more than is in stock by editing its own cart line after the review loads.
test("an item that sold out meanwhile sends the shopper back to the cart", async ({ page, context }) => {
  const email = newEmail("sold-out");
  await addTrousers(page, "XL");
  await page.goto("/en/checkout");
  await fillDelivery(page, email);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(placeOrder(page)).toBeEnabled();

  const token = (await context.cookies()).find((c) => c.name === "dw_cart")!.value;
  const variant = await sku("XL");
  await sql(
    "UPDATE cart_items SET quantity = $2 WHERE cart_id = (SELECT id FROM carts WHERE guest_token = $1)",
    [token, variant.stock_on_hand - variant.stock_reserved + 1],
  );
  await placeOrder(page).click();
  await expect(page).toHaveURL(/\/en\/cart\?notice=stock$/);
  await expect(page.getByRole("main")).toContainText("Some items are no longer available");
  expect(await ordersFor(email)).toHaveLength(0);
});

test("checkout works in Arabic", async ({ page }) => {
  const email = newEmail("arabic");
  await addTrousers(page, "L");
  await page.goto("/ar/checkout");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("الاسم بالكامل").fill("مريم أحمد");
  await page.getByLabel("رقم الموبايل").fill("٠١٠١٢٣٤٥٦٧٨"); // Arabic digits are accepted
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("المحافظة").selectOption("giza");
  await page.getByLabel("المدينة أو المنطقة").fill("الدقي");
  await page.getByLabel("الشارع").fill("12 شارع التحرير");
  await page.getByLabel("العمارة").fill("4");
  await page.getByRole("button", { name: "المتابعة إلى الدفع" }).click();

  await expect(page).toHaveURL(/\/ar\/checkout\/review$/);
  await page.getByRole("button", { name: "تأكيد الطلب" }).click();
  await expect(page).toHaveURL(/\/ar\/checkout\/confirmation\?order=/);
  const [order] = await ordersFor(email);
  expect(order).toMatchObject({ language: "ar", total: 101000 });
  await expect(page.getByTestId("order-number")).toHaveText(`#${order.number}`);
  await expect(page.getByRole("main")).toContainText("01012345678");
});

test("checkout with an empty cart goes back to the cart; unknown order links show not found", async ({ page }) => {
  await page.goto("/en/checkout");
  await expect(page).toHaveURL(/\/en\/cart$/);
  await page.goto("/en/checkout/review");
  await expect(page).toHaveURL(/\/en\/cart$/);
  await page.goto("/en/checkout/confirmation?order=" + "x".repeat(32));
  await expect(page.getByRole("heading", { name: "We couldn’t find this order" })).toBeVisible();
});
