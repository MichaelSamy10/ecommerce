import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, newProduct, newUser, removeOrder, removeUser, signIn, sql, toast, type TestOrder, type TestUser } from "./helpers";

// J-18 Add or edit a product (FR-028; S-28, S-29). Every product here is made by the test and
// deleted afterwards, so the store's sample products stay as other tests expect them.

const PHOTOS = "public/images/email/products/";
let admin: TestUser;
let names: string[] = [];
let orders: TestOrder[] = [];
test.beforeEach(async ({ page }) => {
  admin = await newUser("j18", "admin");
  names = [];
  orders = [];
  await signIn(page, admin.email);
});
test.afterEach(async () => {
  for (const o of orders) await removeOrder(o);
  for (const name of names) await sql("DELETE FROM products WHERE name_en = $1", [name]);
  await removeUser(admin);
});
const fresh = (what: string) => {
  const name = `${what} ${Math.random().toString(36).slice(2, 7)}`;
  names.push(name);
  return name;
};
const find = async (name: string) => (await sql("SELECT * FROM products WHERE name_en = $1", [name]))[0];
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

test("a new product: draft first, then on the store with its photos, colours and sizes", async ({ page }) => {
  test.setTimeout(60_000);
  const name = fresh("Test blouse");
  await page.goto("/en/admin/products");
  await page.getByRole("link", { name: "Add product" }).click();
  await field(page, "Name in English").fill(name);
  await button(page, "Publish").click();
  await expect(page.getByText("Enter a price above 0, like 1250")).toBeVisible();
  await expect(page.getByText("Add at least one photo")).toBeVisible();

  await page.getByRole("tab", { name: "Arabic" }).click();
  await field(page, "Name in Arabic").fill("بلوزة تجربة");
  await field(page, "Category").selectOption({ label: "Tops and knitwear" });
  await field(page, "Price (EGP)").fill("950");
  await button(page, "Add colour").click();
  await button(page, "Add colour").click();
  for (const [i, [en, ar]] of [["Navy", "كحلي"], ["Cream", "كريمي"]].entries()) {
    const row = page.getByRole("group", { name: `Colour ${i + 1}` });
    await row.getByLabel("Colour in English").fill(en);
    await row.getByLabel("Colour in Arabic").fill(ar);
  }
  for (const size of ["S", "M", "L", "XL"]) {
    await field(page, "New size").fill(size);
    await field(page, "New size").press("Enter");
  }
  // 2 colours and 4 sizes make 8 rows (FR-028).
  await expect(page.getByTestId("variant")).toHaveCount(8);
  await field(page, "Stock of Navy M").fill("7");

  await field(page, "Add photos").setInputFiles([`${PHOTOS}denim-jacket.png`, `${PHOTOS}striped-shirt.png`]);
  await expect(page.getByLabel("Colour shown in photo 2")).toBeVisible();
  await page.getByLabel("Colour shown in photo 2").selectOption({ label: "Navy" });
  await page.getByTestId("product-photo").nth(1).dragTo(page.getByTestId("product-photo").first());
  await expect(page.getByLabel("Colour shown in photo 1")).toHaveValue(/.+/);
  await button(page, "Save draft").click();
  await expect(toast(page)).toHaveText("Draft saved");

  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Draft");
  const draft = await find(name);
  expect((await page.request.get(`/en/p/${draft.slug}`)).url()).toContain(draft.slug);
  await page.goto(`/en/p/${draft.slug}`);
  await expect(page.getByRole("heading", { name: "This product is no longer available" })).toBeVisible();

  await page.goto("/en/admin/products");
  await row.getByRole("button", { name: `Publish: ${name}` }).click();
  await expect(row).toContainText("Published");
  await page.goto(`/en/p/${draft.slug}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("950 EGP").first()).toBeVisible();
  await expect(page.locator('main img[src*="api%2Fmedia"]').filter({ visible: true }).first()).toBeVisible();
});

test("a SKU another product has is refused, next to its field", async ({ page }) => {
  const name = fresh("Test scarf");
  const { id } = await newProduct(name);
  const [{ sku }] = await sql("SELECT sku FROM variants WHERE product_id <> $1 ORDER BY id LIMIT 1", [id]);
  await page.goto(`/en/admin/products/${id}`);
  await field(page, "SKU of Teal M").fill(sku.toLowerCase());
  await button(page, "Save").click();
  await expect(page.getByText("This SKU is already used")).toBeVisible();
  await field(page, "SKU of Teal M").fill(`${name.replaceAll(" ", "")}-NEW`);
  await field(page, "Price (EGP)").fill("620.50");
  await button(page, "Save").click();
  await expect(toast(page)).toHaveText("Product saved");
  expect((await find(name)).price).toBe(62050);
});

test("a size in an open order can't be removed, and stock changed meanwhile isn't overwritten", async ({ page }) => {
  const name = fresh("Test vest");
  const { id, slug } = await newProduct(name);
  orders.push(await newOrder({ slug, size: "S" }));
  await page.goto(`/en/admin/products/${id}`);
  await button(page, "Remove size S").click();
  await button(page, "Save").click();
  await expect(page.getByText("A removed colour or size is in open orders.")).toBeVisible();

  await page.goto("/en/admin/products");
  await page.getByRole("dialog", { name: "Discard changes?" }).waitFor({ state: "hidden" });
  await page.goto(`/en/admin/products/${id}`);
  await sql("UPDATE variants SET stock_on_hand = 3 WHERE product_id = $1 AND size = 'M'", [id]);
  await field(page, "Stock of Teal M").fill("20");
  await button(page, "Save").click();
  await expect(page.getByText("The stock changed meanwhile. Reload the page")).toBeVisible();
});

test("photos over 5 MB are refused; leaving with changes asks first; a draft can be deleted", async ({ page }) => {
  const name = fresh("Test cap");
  const { id } = await newProduct(name, "draft");
  await page.goto(`/en/admin/products/${id}`);
  await field(page, "Add photos").setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(page.getByText("Over 5 MB: use a smaller photo")).toBeVisible();

  await page.getByRole("navigation", { name: "Store admin" }).getByRole("link", { name: "Dashboard" }).click();
  const ask = page.getByRole("dialog", { name: "Discard changes?" });
  await ask.getByRole("button", { name: "Keep editing" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/products/${id}$`));

  await button(page, "Delete draft").click();
  await page.getByRole("dialog", { name: "Delete this draft?" }).getByRole("button", { name: "Delete draft" }).click();
  await expect(toast(page)).toHaveText("Draft deleted");
  await expect(page).toHaveURL(/\/admin\/products$/);
  expect(await find(name)).toBeUndefined();
});

test("search and filters narrow the list; guests can't open it", async ({ page, browser }) => {
  const name = fresh("Test shawl");
  await newProduct(name);
  await page.goto("/en/admin/products");
  await input(page, "Search by name or SKU").fill(name.slice(-5).toUpperCase());
  await button(page, "Search").click();
  await expect(page.getByRole("row")).toHaveCount(2); // the head and one product
  await input(page, "Status").selectOption({ label: "Draft" });
  await expect(page.getByText("No products match").filter({ visible: true })).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto("/en/admin/products");
  await expect(guest).toHaveURL(/\/en\/admin\/sign-in\?next=/);
});
