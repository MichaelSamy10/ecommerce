import { expect, test, type Page } from "@playwright/test";

// J-02 Browse a category and filter (FR-004, FR-005; S-03). Uses the seed data: Women > Dresses
// has 6 published dresses; the long knit dress is sold out in every size.

const grid = (page: Page, title = "Dresses") => page.getByRole("list", { name: title });
const count = (page: Page) => page.getByTestId("listing-count");
const filters = (page: Page) => page.getByRole("complementary", { name: "Filters" });
// Checked with toHaveText, which waits: right after opening, the list may still be streaming in.
const names = (page: Page, title?: string) =>
  // A card is <a><div photo/><span name/><span price/></a>.
  grid(page, title).getByRole("listitem").locator("a > span:first-of-type");

test("category shows breadcrumb, title, count and every dress, newest first", async ({ page }) => {
  await page.goto("/en/c/women/dresses");
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(crumbs.getByRole("link", { name: "Women" })).toHaveAttribute("href", "/en/c/women");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dresses");
  await expect(count(page)).toHaveText("6 items");
  await expect(grid(page).getByRole("listitem")).toHaveCount(6);
  await expect(grid(page).getByRole("listitem").first()).toContainText("Wide-sleeve linen dress");
  await expect(grid(page).getByRole("listitem").filter({ hasText: "Long knit dress" })).toContainText("Sold out");
  // 6 items fit on one page, so there are no page links.
  await expect(page.getByRole("navigation", { name: "Pages" })).toHaveCount(0);
});

test("size M and 500–1,000 EGP: grid, chips and count update; sold-out sizes are left out", async ({ page }) => {
  await page.goto("/en/c/women/dresses");
  await filters(page).getByRole("button", { name: "M", exact: true }).click();
  await expect(page).toHaveURL(/\?size=M$/);
  await expect(count(page)).toHaveText("5 items"); // the long knit dress has no M in stock

  await filters(page).getByLabel("Min").fill("500");
  await filters(page).getByLabel("Max").fill("1000");
  await filters(page).getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/\?size=M&min=500&max=1000$/);
  await expect(count(page)).toHaveText("2 items");
  await expect(names(page)).toHaveText(["Striped shirt dress", "Printed cotton dress"]);

  const chips = page.getByRole("group", { name: "Active filters" });
  await expect(chips.getByRole("button", { name: "Remove filter: Size: M" })).toBeVisible();
  await chips.getByRole("button", { name: "Remove filter: 500–1,000 EGP" }).click();
  await expect(count(page)).toHaveText("5 items");
  await chips.getByRole("button", { name: "Clear all" }).click();
  await expect(count(page)).toHaveText("6 items");
  await expect(page).toHaveURL(/\/en\/c\/women\/dresses$/);
});

test("sort by price reorders the grid", async ({ page }) => {
  await page.goto("/en/c/women/dresses");
  await page.getByLabel("Sort by").selectOption("price-asc");
  await expect(page).toHaveURL(/\?sort=price-asc$/);
  await expect(grid(page).getByRole("listitem").first()).toContainText("Striped shirt dress");
  await expect(names(page)).toHaveText([
    "Striped shirt dress",
    "Printed cotton dress",
    "Belted midi dress",
    "Wide-sleeve linen dress",
    "Pleated chiffon dress",
    "Long knit dress",
  ]);
  await page.getByLabel("Sort by").selectOption("price-desc");
  await expect(grid(page).getByRole("listitem").first()).toContainText("Long knit dress");
});

test("a filtered link opens already filtered, and Back undoes a filter", async ({ page }) => {
  await page.goto("/en/c/women/dresses?size=M&sort=price-asc");
  await expect(count(page)).toHaveText("5 items");
  await expect(page.getByLabel("Sort by")).toHaveValue("price-asc");
  await expect(filters(page).getByRole("button", { name: "M", exact: true })).toHaveAttribute("aria-pressed", "true");

  await filters(page).getByRole("button", { name: "XL", exact: true }).click();
  await expect(page).toHaveURL(/size=M&size=XL/);
  await page.goBack();
  await expect(page).toHaveURL(/\?size=M&sort=price-asc$/);
  await expect(filters(page).getByRole("button", { name: "XL", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(count(page)).toHaveText("5 items");
});

test("no matches shows the empty state with Clear filters", async ({ page }) => {
  await page.goto("/en/c/women/dresses?min=5000");
  await expect(page.getByRole("heading", { name: "No items match these filters" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(count(page)).toHaveText("6 items");
});

test("a failed update keeps the old results and offers Retry", async ({ page }) => {
  await page.goto("/en/c/women/dresses");
  await page.route("**/api/listing**", (route) => route.abort("internetdisconnected"));
  await filters(page).getByRole("button", { name: "M", exact: true }).click();

  const alert = page.getByRole("alert").filter({ hasText: "We couldn’t update the results" });
  await expect(alert).toBeVisible();
  await expect(grid(page).getByRole("listitem")).toHaveCount(6); // previous results stay
  await expect(count(page)).toHaveText("6 items");

  await page.unroute("**/api/listing**");
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(count(page)).toHaveText("5 items");
  await expect(alert).toHaveCount(0);
});

test("department page filters by subcategory", async ({ page }) => {
  await page.goto("/en/c/women");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Women");
  await expect(count(page)).toHaveText("8 items");
  await filters(page).getByRole("checkbox", { name: "Trousers" }).check();
  await expect(count(page)).toHaveText("1 item");
  await expect(names(page, "Women")).toHaveText(["Wide cotton trousers"]);
});

test("Arabic category page is right-to-left with Arabic labels", async ({ page }) => {
  await page.goto("/ar/c/women/dresses");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("فساتين");
  await expect(count(page)).toHaveText("6 منتج");
  await expect(page.getByLabel("ترتيب حسب")).toBeVisible();
});

test("unknown category shows the 404 page and is kept out of search results", async ({ page }) => {
  // The prerendered shell is already on its way (status 200) when the page finds the category
  // doesn't exist, so Next.js streams the not-found UI and marks the URL noindex.
  await page.goto("/en/c/women/socks");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn’t find this page");
  // A repeat visit can carry the tag twice; either way the page is noindex.
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu → Women > Dresses, filter sheet, then open a product", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Categories" });
    await menu.locator("summary", { hasText: "Women" }).click();
    await menu.getByRole("link", { name: "Dresses" }).click();
    await expect(page).toHaveURL(/\/en\/c\/women\/dresses$/);
    await expect(count(page)).toHaveText("6 items");

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("button", { name: "M", exact: true }).click();
    await expect(sheet.getByRole("button", { name: "Show 5 items" })).toBeVisible();
    await sheet.getByRole("button", { name: "Show 5 items" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "Filter (1)" })).toBeVisible();

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(390);

    await grid(page).getByRole("link", { name: /Belted midi dress/ }).click();
    await expect(page).toHaveURL(/\/en\/p\/belted-midi-dress$/);
  });
});
