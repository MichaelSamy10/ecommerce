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
