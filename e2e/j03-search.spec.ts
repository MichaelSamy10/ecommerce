import { expect, test, type Page } from "@playwright/test";

// J-03 Search (FR-005, FR-006; S-01, S-04). Uses the seed data.

const count = (page: Page) => page.getByTestId("listing-count");
const filters = (page: Page) => page.getByRole("complementary", { name: "Filters" });
const results = (page: Page, term: string) => page.getByRole("list", { name: `Results for ‘${term}’` });
// Waits for the results: right after opening, the list may still be streaming in.
const expectNames = (page: Page, term: string, names: string[]) =>
  expect(results(page, term).locator("a > span:first-of-type")).toHaveText(names);

test("header search → results for the term", async ({ page }) => {
  await page.goto("/en");
  const box = page.getByRole("banner").getByRole("searchbox");
  await box.fill("linen");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/en\/search\?q=linen$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Results for ‘linen’");
  await expect(count(page)).toHaveText("2 items");
  await expectNames(page, "linen", ["Tie-waist linen trousers", "Men’s linen shirt"]);
  // The page's own search box shows the term, ready to refine.
  await expect(page.getByRole("main").getByRole("searchbox")).toHaveValue("linen");
});

test("Arabic terms find the same products, and spelling variants match", async ({ page }) => {
  await page.goto("/ar/search?q=" + encodeURIComponent("كتان"));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(count(page)).toHaveText("2 منتج");

  // أحمر and احمر are the same word; colours are searched too.
  for (const term of ["أحمر", "احمر"]) {
    await page.goto("/ar/search?q=" + encodeURIComponent(term));
    await expect(count(page)).toHaveText("3 منتج");
    await expect(page.getByRole("main")).toContainText("فستان سهرة دانتيل وساتان");
  }
});

test("every word must match, and words match from their start", async ({ page }) => {
  await page.goto("/en/search?q=linen+shirt");
  await expect(count(page)).toHaveText("1 item");
  await expectNames(page, "linen shirt", ["Men’s linen shirt"]);

  await page.goto("/en/search?q=olive+dress");
  await expect(count(page)).toHaveText("1 item");
  await expectNames(page, "olive dress", ["Satin wrap dress"]);

  await page.goto("/en/search?q=men"); // not the "Women" department
  await expect(count(page)).toHaveText("31 items");
});

test("filters and sort work on results and keep the term", async ({ page }) => {
  await page.goto("/en/search?q=linen");
  await filters(page).getByRole("checkbox", { name: "Shirts · Men" }).check();
  await expect(page).toHaveURL(/\?q=linen&sub=men\.shirts$/);
  await expect(count(page)).toHaveText("1 item");
  await expectNames(page, "linen", ["Men’s linen shirt"]);

  await page.getByRole("group", { name: "Active filters" }).getByRole("button", { name: "Clear all" }).click();
  await page.getByLabel("Sort by").selectOption("price-asc");
  await expect(page).toHaveURL(/\?q=linen&sort=price-asc$/);
  await expect(results(page, "linen").getByRole("listitem").first()).toContainText("Men’s linen shirt");
  await expectNames(page, "linen", ["Men’s linen shirt", "Tie-waist linen trousers"]);
});

test("no results: the term, tips and department links", async ({ page }) => {
  await page.goto("/en/search?q=linen+shirt+tuxedo");
  await expect(page.getByRole("heading", { name: "No results for ‘linen shirt tuxedo’" })).toBeVisible();
  await expect(page.getByText("Checking the spelling")).toBeVisible();
  const browse = page.getByRole("navigation", { name: "Or browse a department" });
  await expect(browse.getByRole("link")).toHaveText(["Women", "Men", "Kids"]);
  await browse.getByRole("link", { name: "Men", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/c\/men$/);
});

test("a 1-character term doesn't search; result pages are noindex", async ({ page }) => {
  await page.goto("/en/search?q=a");
  await expect(page.getByText("Enter at least 2 characters")).toBeVisible();
  await expect(count(page)).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // An empty search from the header does nothing.
  await page.goto("/en");
  await page.getByRole("banner").getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/en$/);
});

test("searching again from the results page shows the new results", async ({ page }) => {
  await page.goto("/en/search?q=linen");
  const box = page.getByRole("main").getByRole("searchbox");
  await box.fill("puffer");
  await box.press("Enter");
  await expect(page).toHaveURL(/\?q=puffer$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Results for ‘puffer’");
  await expectNames(page, "puffer", ["Hooded puffer jacket"]);
});
