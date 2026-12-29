import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, removeOrder, sql, toast, type TestOrder } from "./helpers";

// J-14 Request a return (FR-024; S-20, S-21).

const orders: TestOrder[] = [];
const make = async (o: Parameters<typeof newOrder>[0] = {}) => {
  const order = await newOrder({ status: "delivered", ...o });
  orders.push(order);
  return order;
};
test.afterEach(async () => {
  while (orders.length) await removeOrder(orders.pop()!);
});

const PHOTO = "public/images/email/products/striped-shirt.png";
const returnLink = (page: Page) => page.getByRole("link", { name: "Return items" }).filter({ visible: true });
const returnsOf = (order: TestOrder) =>
  sql("SELECT r.*, (SELECT sum(quantity) FROM return_items WHERE return_id = r.id)::int AS units, (SELECT count(*) FROM media WHERE return_id = r.id)::int AS photos FROM return_requests r WHERE order_id = $1", [order.id]);

test("a cash order: items, reason, photo and wallet are sent, and the order shows the return", async ({ page }) => {
  const order = await make({ quantity: 2, deliveredDaysAgo: 5 });
  await page.goto(`/en/order?key=${order.token}`);
  await returnLink(page).click();
  await button(page, "Send request").click();
  await expect(page.getByText("Choose at least one item")).toBeVisible();
  await expect(page.getByText("Fill in this field")).toHaveCount(2);

  await page.getByRole("checkbox").filter({ visible: true }).check();
  await page.getByRole("combobox", { name: /^Quantity of/ }).selectOption("2");
  await input(page, "Reason").selectOption({ label: "Wrong size" });
  await input(page, "Bank account").check();
  await input(page, "IBAN").fill("EG00 1234");
  await button(page, "Send request").click();
  await expect(page.getByText("Enter an Egyptian IBAN: EG and 27 digits")).toBeVisible();
  await input(page, "Mobile wallet").check();
  await input(page, "Wallet number").fill("010 9876 5432");
  await input(page, "Add photos").setInputFiles(PHOTO);
  await expect(page.getByRole("img", { name: "Photo 1" })).toBeVisible();
  await button(page, "Send request").click();

  await expect(toast(page)).toHaveText("Return requested");
  await expect(page.getByTestId("return")).toContainText("Return requested");
  await expect(returnLink(page)).toHaveCount(0);
  const [r] = await returnsOf(order);
  expect(r).toMatchObject({ status: "requested", reason: "wrong_size", refund_method: "wallet", units: 2, photos: 1 });
  // The wallet number is not readable in the database.
  expect(r.refund_account).toMatch(/^v1\./);
  expect(r.refund_account).not.toContain("01098765432");
});

test("a card order goes back to the card; the other unit can be returned later", async ({ page }) => {
  const order = await make({ payment: "card", quantity: 2 });
  await page.goto(`/en/order/return?key=${order.token}`);
  await expect(page.getByText("The money goes back to the card you paid with.")).toBeVisible();
  await page.getByRole("checkbox").check();
  await input(page, "Reason").selectOption({ label: "Damaged" });
  await button(page, "Send request").click();
  await expect(page.getByTestId("return")).toHaveCount(1);
  await expect(returnLink(page)).toBeVisible();
  expect((await returnsOf(order))[0]).toMatchObject({ refund_method: "card", refund_account: null, units: 1 });
});

test("photos that are too big or not pictures are refused", async ({ page }) => {
  const order = await make();
  await page.goto(`/en/order/return?key=${order.token}`);
  const add = input(page, "Add photos");
  await add.setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(page.getByText("Each photo can be 5 MB at most")).toBeVisible();
  await add.setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await expect(page.getByText("We couldn’t read this photo.")).toBeVisible();
  await add.setInputFiles([PHOTO, PHOTO, PHOTO, PHOTO]);
  await expect(page.getByText("You can add 3 photos at most")).toBeVisible();
  await expect(page.getByRole("img", { name: /^Photo/ })).toHaveCount(3);
});

test("no return after 14 days or for final sale, with the reason", async ({ page }) => {
  const late = await make({ deliveredDaysAgo: 15 });
  await page.goto(`/en/order?key=${late.token}`);
  await expect(page.getByText(/^The return window ended on \d/)).toBeVisible();
  await expect(returnLink(page)).toHaveCount(0);
  await page.goto(`/en/order/return?key=${late.token}`);
  await expect(page).toHaveURL(new RegExp(`/en/order\\?key=${late.token}$`));

  const final = await make({ slug: "knit-cardigan" });
  await page.goto(`/en/order?key=${final.token}`);
  await expect(page.getByText("Final sale items can’t be returned")).toBeVisible();
  await expect(returnLink(page)).toHaveCount(0);
});

test("the form fits a phone in Arabic", async ({ page }) => {
  const order = await make({ quantity: 2 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/ar/order/return?key=${order.token}`);
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("heading", { level: 1, name: "إرجاع قطع" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
