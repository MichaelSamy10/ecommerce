import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, newProduct, newUser, removeOrder, removeUser, signIn, sql, stockOf, toast, type TestOrder, type TestUser } from "./helpers";

// J-19 Update stock (FR-029; S-30), on a product made by the test: Teal in S and M, 4 of each.

let admin: TestUser;
let name = "";
let slug = "";
let orders: TestOrder[] = [];
test.beforeEach(async ({ page }) => {
  admin = await newUser("j19", "admin");
  name = `Stock tee ${Math.random().toString(36).slice(2, 8)}`;
  ({ slug } = await newProduct(name));
  orders = [];
  await signIn(page, admin.email);
});
test.afterEach(async () => {
  for (const o of orders) await removeOrder(o);
  await sql("DELETE FROM products WHERE name_en = $1", [name]);
  await removeUser(admin);
});
const row = (page: Page, size: string) => page.getByRole("row").filter({ hasText: `${slug}-${size}`.toUpperCase() }).filter({ visible: true });
const find = async (page: Page) => {
  await page.goto("/en/admin/inventory");
  await input(page, "Search by name or SKU").fill(slug);
  await button(page, "Search").click();
  await expect(page.getByRole("row")).toHaveCount(3); // the head and two sizes
};

test("a new stock number is saved in the table and shows in the store at once", async ({ page }) => {
  await page.goto(`/en/p/${slug}`);
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: "M", exact: true }).click();
  await expect(page.getByText("Only 4 left").filter({ visible: true }).first()).toBeVisible();

  await find(page);
  await expect(row(page, "M")).toContainText("Low stock");
  const stock = input(page, `Stock of ${name} Teal M`);
  await stock.fill("-2");
  await stock.press("Enter");
  await expect(page.getByText("Enter a whole number, 0 or more")).toBeVisible();
  await stock.fill("2.5");
  await stock.press("Enter");
  await expect(page.getByText("Enter a whole number, 0 or more")).toBeVisible();
  await stock.fill("٢٠");
  await button(page, `Save stock of ${name} Teal M`).click();
  await expect(toast(page)).toHaveText("Stock saved");
  await expect(stock).toHaveValue("20");
  await expect(row(page, "M")).not.toContainText("Low stock");

  await page.goto(`/en/p/${slug}`);
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: "M", exact: true }).click();
  await expect(page.getByText("Only 4 left").filter({ visible: true })).toHaveCount(0);
});

test("units in open orders are reserved; a number changed meanwhile isn't overwritten", async ({ page }) => {
  orders.push(await newOrder({ slug, size: "S", quantity: 3 }));
  await find(page);
  await expect(row(page, "S").getByRole("cell").nth(5)).toHaveText("3");
  await expect(row(page, "S").getByRole("cell").nth(6)).toContainText("1");

  await sql("UPDATE variants SET stock_on_hand = 3 WHERE id = $1", [orders[0].variantId]);
  const stock = input(page, `Stock of ${name} Teal S`);
  await stock.fill("30");
  await stock.press("Enter");
  await expect(page.getByText("This stock changed meanwhile. Check the new number")).toBeVisible();
  await expect(stock).toHaveValue("3");
  expect((await stockOf(orders[0].variantId)).onHand).toBe(3);
});

test("Low stock narrows the list, and the dashboard links to it; Arabic works too", async ({ page }) => {
  await sql("UPDATE variants SET stock_on_hand = 50 WHERE sku = $1", [`${slug}-S`.toUpperCase()]);
  await page.goto("/en/admin");
  await page.getByRole("link", { name: /Low stock items/ }).click();
  await expect(page).toHaveURL(/\/admin\/inventory\?stock=low/);
  await expect(input(page, "Show")).toHaveValue("low");
  await expect(row(page, "M")).toBeVisible();
  await expect(row(page, "S")).toHaveCount(0);

  await page.goto(`/ar/admin/inventory?q=${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: "المخزون" })).toBeVisible();
  await expect(row(page, "M")).toContainText("أزرق");
});
