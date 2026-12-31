import "dotenv/config";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Client } from "pg";

// J-05 Manage the cart (FR-010, FR-011; S-07). Uses the seed data: the linen trousers have S 6, M 12,
// L 2 in every colour (1,250 EGP); the men's linen shirt is 850 EGP; the long lace dress is sold out.
// Flags are set up by editing this test's own cart rows, so other tests are not affected.

const sql = async (query: string, params: unknown[] = []) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
};

async function cartId(context: BrowserContext): Promise<number> {
  const token = (await context.cookies()).find((c) => c.name === "dw_cart")!.value;
  return (await sql("SELECT id FROM carts WHERE guest_token = $1", [token]))[0].id;
}

async function add(page: Page, path: string, size: string, times = 1) {
  await page.goto(path);
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: size, exact: true }).click();
  for (let i = 1; i < times; i++) await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Added to cart|so we added/ })).toBeVisible();
}

const LINEN = "/en/p/tie-waist-linen-trousers";
const SHIRT = "/en/p/mens-linen-shirt";
const lines = (page: Page) => page.getByRole("list", { name: "Items in your cart" }).getByRole("listitem");
const subtotal = (page: Page) => page.getByTestId("cart-subtotal");
const cartLink = (page: Page) => page.getByRole("banner").getByRole("link", { name: /^Cart/ }).last();

test("empty cart shows Continue shopping", async ({ page }) => {
  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cart");
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
  await page.getByRole("link", { name: "Continue shopping" }).click();
  await expect(page).toHaveURL(/\/en$/);
});

test("lists items with photo, colour, size, quantity and prices; View cart opens it", async ({ page }) => {
  await add(page, LINEN, "M");
  await page.getByRole("link", { name: "View cart" }).click();
  await expect(page).toHaveURL(/\/en\/cart$/);
  await add(page, SHIRT, "L");
  await page.goto("/en/cart");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cart (2)");
  await expect(lines(page)).toHaveCount(2);
  const trousers = lines(page).first();
  await expect(trousers.getByRole("link", { name: "Tie-waist linen trousers" })).toHaveAttribute("href", LINEN);
  await expect(trousers).toContainText("Beige · Size M");
  await expect(trousers).toContainText("1,250 EGP");
  await expect(trousers.locator("img")).toHaveAttribute("src", /17135748/);
  await expect(subtotal(page)).toHaveText("2,100 EGP");
  await expect(page.getByRole("main")).toContainText("Calculated at checkout");
  await expect(page.getByRole("link", { name: "Checkout" })).toHaveAttribute("href", "/en/checkout");
});

test("changing a quantity or removing an item updates totals and the header at once", async ({ page }) => {
  await add(page, LINEN, "M");
  await add(page, SHIRT, "L");
  await page.goto("/en/cart");

  const trousers = lines(page).filter({ hasText: "Tie-waist linen trousers" });
  await trousers.getByRole("button", { name: "Increase quantity" }).click();
  await expect(trousers.getByRole("group")).toContainText("2");
  await expect(subtotal(page)).toHaveText("3,350 EGP");
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 3 items");

  await page.getByRole("button", { name: "Remove Men’s linen shirt" }).click();
  await expect(lines(page)).toHaveCount(1);
  await expect(subtotal(page)).toHaveText("2,500 EGP");
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 2 items");

  // Saved: still there after a reload.
  await page.reload();
  await expect(subtotal(page)).toHaveText("2,500 EGP");

  await page.getByRole("button", { name: "Remove Tie-waist linen trousers" }).click();
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
  await expect(cartLink(page)).toHaveAccessibleName("Cart");
});

test("quantity can't go above the stock", async ({ page }) => {
  await add(page, LINEN, "L", 2); // L has 2
  await page.goto("/en/cart");
  const line = lines(page).first();
  await expect(line.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
  await expect(line).toContainText("Only 2 available");
});

test("a changed price is flagged and the new price is used (FR-011)", async ({ page, context }) => {
  await add(page, SHIRT, "M");
  // The shirt is 850 EGP now; pretend it was 900 EGP when added.
  await sql("UPDATE cart_items SET unit_price = 90000 WHERE cart_id = $1", [await cartId(context)]);
  await page.goto("/en/cart");
  await expect(lines(page).first()).toContainText("Price changed to 850 EGP (was 900 EGP)");
  await expect(subtotal(page)).toHaveText("850 EGP");
  await expect(page.getByRole("link", { name: "Checkout" })).toBeVisible();
});

test("a sold-out item is flagged and blocks checkout until removed", async ({ page, context }) => {
  await add(page, LINEN, "M");
  // Put a sold-out variant (the long lace trousers) in this cart.
  const id = await cartId(context);
  await sql(
    `INSERT INTO cart_items (cart_id, variant_id, quantity, unit_price)
     SELECT $1, v.id, 1, p.price FROM variants v JOIN products p ON p.id = v.product_id
     WHERE p.slug = 'long-lace-dress' LIMIT 1`,
    [id],
  );
  await page.goto("/en/cart");

  const lace = lines(page).filter({ hasText: "Long lace dress" });
  await expect(lace).toContainText("No longer available. Remove it to continue");
  await expect(subtotal(page)).toHaveText("1,250 EGP");
  await expect(page.getByRole("link", { name: "Checkout" })).toHaveCount(0);
  await expect(page.getByText("Remove the items that are no longer available to check out.")).toBeVisible();

  await lace.getByRole("button", { name: /^Remove/ }).click();
  await expect(page.getByRole("link", { name: "Checkout" })).toBeVisible();
});

test("a quantity above the stock left is lowered and flagged", async ({ page, context }) => {
  await add(page, LINEN, "L");
  await sql("UPDATE cart_items SET quantity = 5 WHERE cart_id = $1", [await cartId(context)]);
  await page.goto("/en/cart");
  await expect(lines(page).first()).toContainText("Only 2 left, so we lowered the quantity from 5");
  await expect(subtotal(page)).toHaveText("2,500 EGP");
  await page.reload();
  await expect(lines(page).first().getByRole("group")).toContainText("2");
});

test("Arabic cart is right-to-left with Arabic labels", async ({ page }) => {
  await add(page, LINEN, "S");
  await page.goto("/ar/cart");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("السلة (1)");
  await expect(page.getByRole("list", { name: "المنتجات في سلتك" })).toContainText("بيج · مقاس S");
  await expect(page.getByRole("link", { name: "إتمام الطلب" })).toBeVisible();
  await expect(page.getByTestId("cart-subtotal")).toHaveText("1,250 ج.م");
});
