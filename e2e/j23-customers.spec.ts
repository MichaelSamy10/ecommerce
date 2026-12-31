import { expect, test, type Page } from "@playwright/test";
import { formatAmount } from "../src/lib/money";
import { newOrder, newUser, removeOrder, removeUser, signIn, sql, type TestOrder, type TestUser } from "./helpers";

// J-23 Look up a customer (FR-033; S-34, S-32). Customers and orders are made by the tests in the database.

let admin: TestUser;
let users: TestUser[] = [];
let orders: TestOrder[] = [];
const tag = () => Math.random().toString(36).slice(2, 8);

test.beforeEach(async ({ page }) => {
  admin = await newUser("j23", "admin");
  users = [];
  orders = [];
  await signIn(page, admin.email);
});
test.afterEach(async () => {
  for (const o of orders) await removeOrder(o);
  for (const u of users) await removeUser(u);
  await removeUser(admin);
});

async function order(o: Parameters<typeof newOrder>[0] = {}) {
  const made = await newOrder(o);
  orders.push(made);
  return made;
}
/** Cancels a placed order, giving its reserved stock back as the site does. */
async function cancel(o: TestOrder) {
  await sql(`UPDATE orders SET status = 'cancelled' WHERE id = $1`, [o.id]);
  await sql("UPDATE variants SET stock_reserved = stock_reserved - 1 WHERE id = $1", [o.variantId]);
}
const search = async (page: Page, q: string) => {
  await page.getByRole("searchbox", { name: "Search by name, email or mobile" }).fill(q);
  await page.getByRole("searchbox", { name: "Search by name, email or mobile" }).press("Enter");
  await expect(page).toHaveURL(/[?&]q=/);
};
const table = (page: Page) => page.getByRole("region", { name: "Customers" });

test("a guest is found by mobile, with both orders, what they spent and where they were delivered", async ({ page }) => {
  const name = `Guest ${tag()}`;
  const first = await order();
  const second = await order();
  // Same guest, same email: the second order was cancelled.
  await sql("UPDATE orders SET email = upper($1), contact_name = $2 WHERE id IN ($3, $4)", [first.email, name, first.id, second.id]);
  await cancel(second);

  await page.goto("/en/admin");
  await page.getByRole("navigation", { name: "Store admin" }).getByRole("link", { name: "Customers" }).click();
  await expect(page).toHaveURL(/\/en\/admin\/customers$/);
  await search(page, first.mobile);
  const row = table(page).getByRole("row").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Guest");
  await expect(row.getByRole("cell").nth(3)).toHaveText("2");
  // Only the first counts as spent.
  await expect(row.getByRole("cell").nth(4)).toHaveText(`${formatAmount(first.total)} EGP`);

  await row.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
  await expect(page.getByText("Guest, no account")).toBeVisible();
  await expect(page.getByRole("link", { name: second.mobile })).toHaveAttribute("href", `tel:${second.mobile}`);
  await expect(page.getByRole("region", { name: "Delivered to" })).toContainText("5 Nile St");
  for (const o of [first, second]) await expect(page.getByRole("link", { name: `#${o.number}` })).toBeVisible();

  await page.getByRole("link", { name: `#${first.number}` }).click();
  await expect(page).toHaveURL(new RegExp(`/en/admin/orders/${first.number}$`));
});

test("an account gathers its guest orders, shows saved addresses and is reached from an order", async ({ page }) => {
  const user = await newUser("j23-shopper");
  users.push(user);
  const name = `Shopper ${tag()}`;
  await sql("UPDATE users SET name = $1, marketing_opt_in = true WHERE id = $2", [name, user.id]);
  await sql(
    `INSERT INTO addresses (user_id, recipient_name, mobile, governorate_id, city_area, street, building, is_default)
     SELECT $1, 'Mariam Ahmed', '01012345678', z.id, 'Heliopolis', '22 Merghany St', '3', true FROM shipping_zones z WHERE z.code = 'cairo'`,
    [user.id],
  );
  const mine = await order({ user });
  // Placed as a guest before signing up, with the same email in capitals.
  const asGuest = await order();
  await sql("UPDATE orders SET email = upper($1) WHERE id = $2", [user.email, asGuest.id]);

  await page.goto("/en/admin/customers");
  await search(page, user.email);
  const row = table(page).getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("Account");
  await expect(row.getByRole("cell").nth(3)).toHaveText("2");
  // Not listed a second time as a guest.
  await page.getByRole("link", { name: /^Guests/ }).click();
  await expect(page.getByText("No customers found")).toBeVisible();

  // From the guest order's page to the account.
  await page.goto(`/en/admin/orders/${asGuest.number}`);
  await page.getByRole("link", { name: "All orders of this customer" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
  await expect(page.getByText("Account", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Saved addresses" })).toContainText("Default");
  await expect(page.getByRole("region", { name: "Saved addresses" })).toContainText("22 Merghany St");
  await expect(page.getByRole("region", { name: "Contact" })).toContainText("Marketing emails");
  for (const o of [mine, asGuest]) await expect(page.getByRole("link", { name: `#${o.number}` })).toBeVisible();
});

test("no match says so, and the page works in Arabic", async ({ page }) => {
  await page.goto("/en/admin/customers?q=nobody-" + tag());
  await expect(page.getByText("No customers found")).toBeVisible();
  await page.goto("/ar/admin/customers?q=nobody-" + tag());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("العملاء");
  await expect(page.getByText("لا يوجد عملاء")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
