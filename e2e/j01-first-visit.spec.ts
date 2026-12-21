import { expect, test } from "@playwright/test";

// J-01 First visit and language choice (FR-001, FR-003, FR-004, FR-036)

test("first visit opens in English, left-to-right, even for an Arabic browser", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ar-EG", extraHTTPHeaders: { "accept-language": "ar-EG,ar;q=0.9" } });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Winter looks are here");
  await context.close();
});

test("switching to Arabic reloads the same page right-to-left and is remembered", async ({ page, context }) => {
  await page.goto("/en");
  await page.getByRole("banner").getByRole("link", { name: "التصفح بالعربية" }).click();
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("إطلالات الشتاء وصلت");

  const cookie = (await context.cookies()).find((c) => c.name === "NEXT_LOCALE");
  expect(cookie?.value).toBe("ar");
  // Remembered for about a year
  expect(cookie!.expires * 1000 - Date.now()).toBeGreaterThan(360 * 24 * 60 * 60 * 1000);

  await page.goto("/");
  await expect(page).toHaveURL(/\/ar$/);
});

test("language switch keeps the path and query", async ({ page }) => {
  await page.goto("/ar/some/old-link?ref=ig");
  await page.getByRole("banner").getByRole("link", { name: "Browse in English" }).click();
  await expect(page).toHaveURL(/\/en\/some\/old-link\?ref=ig$/);
});

test("home has hreflang alternates and the catalog rows", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute("href", /\/ar$/);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en$/);

  const newIn = page.getByRole("list", { name: "New in" });
  await expect(newIn.getByRole("listitem")).toHaveCount(11); // every seeded product (≤ 12)
  await expect(newIn.getByRole("listitem").first()).toContainText("Wide-sleeve linen dress");

  const best = page.locator("section", { has: page.getByRole("heading", { name: "Best sellers" }) });
  await expect(best.getByRole("listitem").first()).toContainText("Knit cardigan");
  await expect(best.getByRole("listitem").first()).toContainText("Sale");
});

test("unknown links show the 404 page with search and Go to home", async ({ page }) => {
  const res = await page.goto("/en/abc");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn’t find this page");
  await expect(page.getByRole("main").getByRole("searchbox")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Go to home" }).click();
  await expect(page).toHaveURL(/\/en$/);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const locale of ["ar", "en"]) {
    test(`home does not scroll sideways at 390px (${locale})`, async ({ page }) => {
      await page.goto(`/${locale}`);
      const [scrollW, clientW] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scrollW).toBe(clientW);
    });
  }

  test("menu lists departments; a 1-character search asks for 2", async ({ page }) => {
    await page.goto("/ar");
    await page.getByRole("button", { name: "القائمة" }).click();
    const menu = page.getByRole("dialog");
    await expect(menu).toBeVisible();
    await expect(menu.getByText("نساء", { exact: true })).toBeVisible();
    await menu.getByText("نساء", { exact: true }).click();
    await expect(menu.getByRole("link", { name: "فساتين" })).toHaveAttribute("href", "/ar/c/women/dresses");
    await menu.getByRole("button", { name: "إغلاق القائمة" }).click();
    await expect(menu).toBeHidden();

    await page.getByRole("button", { name: "بحث" }).click();
    const box = page.locator("#mobile-search").getByRole("searchbox");
    await box.fill("ف");
    await box.press("Enter");
    await expect(page.getByText("اكتب حرفين على الأقل")).toBeVisible();
    await expect(page).toHaveURL(/\/ar$/);
  });
});
