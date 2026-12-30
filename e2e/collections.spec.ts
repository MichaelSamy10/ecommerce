import { expect, test } from "@playwright/test";

// New in and Best sellers pages, linked from the home page and the header.

test("the home banner and header open the New in page", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: "Shop new in" }).click();
  await expect(page).toHaveURL(/\/en\/new$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("New in");
  await expect(page.locator("main li a[href*='/p/']").first()).toBeVisible();
});

test("Best sellers opens in Arabic with a title, products or a way to New in", async ({ page }) => {
  await page.goto("/ar/best-sellers");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("الأكثر مبيعًا");
  const products = page.locator("main li a[href*='/p/']");
  if ((await products.count()) === 0) {
    await page.getByRole("link", { name: "تسوّق الجديد" }).click();
    await expect(page).toHaveURL(/\/ar\/new$/);
  }
});

test("the header marks the link of the page that is open, and only that one", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Categories" });
  await page.goto("/en/c/women");
  await expect(nav.getByRole("link", { name: "Women" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "New in" })).not.toHaveAttribute("aria-current", "page");
  await page.goto("/en/new");
  await expect(nav.getByRole("link", { name: "New in" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Women" })).not.toHaveAttribute("aria-current", "page");
  await page.goto("/en");
  await expect(nav.locator("[aria-current]")).toHaveCount(0);
});
