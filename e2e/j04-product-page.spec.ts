import { expect, test, type Page } from "@playwright/test";

// J-04 View a product and add to cart (FR-007, FR-008, FR-009; S-01, S-05, S-06). Uses the seed data:
// the linen trousers have XS 0, S 6, M 12, L 2, XL 4 in every colour; the long lace dress is sold out.

const LINEN = "/en/p/tie-waist-linen-trousers";
const sizeButton = (page: Page, size: string) =>
  page.getByRole("group", { name: "Size" }).getByRole("button", { name: size, exact: true });
const addButton = (page: Page) => page.getByRole("button", { name: "Add to cart" });
const cartLink = (page: Page) => page.getByRole("banner").getByRole("link", { name: /^Cart/ }).last();

test("shows photos, price, colours, sizes and details", async ({ page }) => {
  await page.goto(LINEN);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tie-waist linen trousers");
  const main = page.getByRole("main");
  await expect(main).toContainText("1,250 EGP");
  await expect(main.locator("s")).toContainText("1,500 EGP");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Home/Women/Trousers and skirts/Tie-waist linen trousers");
  await expect(page.getByRole("group", { name: "Colour" }).getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Beige" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "Photos" }).getByRole("button")).toHaveCount(3);
  await expect(main).toContainText("Material and care");
  await expect(main).toContainText("within 14 days of delivery");

  // Sold-out size: crossed out and can't be picked (FR-007).
  const xs = page.getByRole("button", { name: "XS, sold out" });
  await expect(xs).toBeDisabled();
  await expect(xs).toHaveCSS("text-decoration-line", "line-through");
});

test("picking a colour shows its photo", async ({ page }) => {
  await page.goto(LINEN);
  await page.getByRole("button", { name: "Mustard" }).click();
  await expect(page.getByText("Colour: Mustard")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoom in on the photo" }).getByRole("img")).toHaveAttribute(
    "alt",
    "Tie-waist linen trousers, mustard",
  );
  await expect(page.getByRole("button", { name: "Photo 2 of 3" })).toHaveAttribute("aria-pressed", "true");
});

test("Add without a size asks for one and adds nothing", async ({ page }) => {
  await page.goto(LINEN);
  await addButton(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Choose a size first" })).toBeVisible();
  await expect(cartLink(page)).toHaveAccessibleName("Cart");
});

test("stock message follows the size; quantity is capped at the stock", async ({ page }) => {
  await page.goto(LINEN);
  await sizeButton(page, "M").click();
  await expect(page.getByText("In stock")).toBeVisible();

  await sizeButton(page, "L").click();
  await expect(sizeButton(page, "L")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Only 2 left")).toBeVisible();
  const plus = page.getByRole("button", { name: "Increase quantity" });
  await plus.click();
  await plus.click();
  await expect(page.getByText("Only 2 available in this size")).toBeVisible();
  await expect(page.getByRole("group", { name: "Quantity" })).toContainText("2");
});

test("Add to cart → confirmation, the header count goes up and stays after reload", async ({ page, context }) => {
  await page.goto(LINEN);
  await sizeButton(page, "M").click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await addButton(page).click();

  const status = page.getByRole("status").filter({ hasText: "Added to cart" });
  await expect(status).toBeVisible();
  await expect(status.getByRole("link", { name: "View cart" })).toHaveAttribute("href", "/en/cart");
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 2 items");

  // The guest cart is kept in an http-only cookie for 30 days (FR-010).
  const cookie = (await context.cookies()).find((c) => c.name === "dw_cart");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie!.expires * 1000 - Date.now()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);

  await page.goto("/en");
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 2 items");
});

test("adding more than the stock adds only what is left (FR-009)", async ({ page }) => {
  await page.goto(LINEN);
  await sizeButton(page, "L").click();
  await addButton(page).click();
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 1 item");

  // 2 available and 1 in the cart: asking for 2 more adds 1.
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await addButton(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Only 2 available, so we added 1" })).toBeVisible();
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 2 items");

  await addButton(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Only 2 available, and they’re all in your cart" })).toBeVisible();
  await expect(cartLink(page)).toHaveAccessibleName("Cart, 2 items");
});

test("size guide shows the chart for the product type in cm (FR-008)", async ({ page }) => {
  await page.goto(LINEN);
  await page.getByRole("button", { name: "Size guide" }).click();
  const dialog = page.getByRole("dialog", { name: "Size guide" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("centimetres");
  await expect(dialog.getByRole("columnheader")).toHaveText(["Size", "Waist", "Hips", "Inseam"]);
  await expect(dialog.getByRole("row", { name: /^M\b/ })).toContainText("96");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a sold-out product reads Out of stock", async ({ page }) => {
  await page.goto("/en/p/long-lace-dress");
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled();
  await expect(page.getByRole("group", { name: "Size" }).getByRole("button", { disabled: false })).toHaveCount(0);
});

test("Arabic product page is right-to-left, with structured data", async ({ page }) => {
  await page.goto("/ar/p/tie-waist-linen-trousers");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("بنطلون كتان برباط خصر");
  await expect(page.getByRole("button", { name: "أضف إلى السلة" })).toBeVisible();
  await expect(page.getByRole("button", { name: "دليل المقاسات" })).toBeVisible();
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(ld).toMatchObject({ "@type": "Product", offers: { priceCurrency: "EGP", price: "1250.00" } });
});

test("an unknown product shows the 404 page", async ({ page }) => {
  await page.goto("/en/p/no-such-product");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn’t find this page");
});
