import { createHash, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, newUser, PASSWORD, removeOrder, removeUser, signIn, sql, type TestOrder, type TestUser } from "./helpers";

// J-17 Admin sign-in and dashboard (FR-027, FR-034; S-26, S-27).

const users: TestUser[] = [];
const orders: TestOrder[] = [];
const account = async (role: "admin" | "customer") => {
  const user = await newUser("j17", role);
  users.push(user);
  return user;
};
test.afterEach(async () => {
  while (orders.length) await removeOrder(orders.pop()!);
  while (users.length) await removeUser(users.pop()!);
});

async function fill(page: Page, email: string, password = PASSWORD) {
  await expect(page.getByRole("heading", { level: 1, name: "Admin sign in" })).toBeVisible();
  await input(page, "Email").fill(email);
  await input(page, "Password").fill(password);
  await button(page, "Sign in").click();
}
const dashboard = (page: Page) => page.getByRole("heading", { level: 1, name: "Dashboard" }).filter({ visible: true });

test("an admin signs in, sees what needs doing, and signs out", async ({ page }) => {
  const admin = await account("admin");
  const order = await newOrder();
  orders.push(order);
  await page.goto("/en/admin");
  await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
  await fill(page, admin.email, "not the password");
  await expect(page.getByText("Email or password is incorrect")).toBeVisible();
  await fill(page, admin.email);

  await expect(dashboard(page)).toBeVisible();
  const toConfirm = page.getByRole("list", { name: "To do and sales" }).getByRole("link", { name: /^To confirm/ });
  await expect(toConfirm).toHaveText(/[1-9]\d*$/);
  await expect(toConfirm).toHaveAttribute("href", "/en/admin/orders?status=placed");
  await expect(page.getByText("Sales today")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(`#${order.number}`) })).toContainText("Omar Hassan");
  // The panel has no store header.
  await expect(page.getByRole("link", { name: "Cart" })).toHaveCount(0);

  await button(page, "Sign out").click();
  await expect(page).toHaveURL(/\/en\/admin\/sign-in$/);
  await page.goto("/en/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Admin sign in" })).toBeVisible();
});

test("a customer can't get in", async ({ page }) => {
  const customer = await account("customer");
  await page.goto("/en/admin/sign-in");
  await fill(page, customer.email);
  await expect(page.getByText("Email or password is incorrect")).toBeVisible();
  await signIn(page, customer.email);
  await page.goto("/en/admin");
  await expect(page.getByText("This account can’t open the admin panel.")).toBeVisible();
  await expect(dashboard(page)).toHaveCount(0);
});

test("after 8 hours without a visit the admin signs in again", async ({ page }) => {
  const admin = await account("admin");
  await page.goto("/en/admin");
  await fill(page, admin.email);
  await expect(dashboard(page)).toBeVisible();
  const idle = (minutes: number) => sql("UPDATE sessions SET last_seen_at = (now() AT TIME ZONE 'utc') - make_interval(mins => $2) WHERE user_id = $1", [admin.id, minutes]);
  await idle(7 * 60);
  await page.reload();
  await expect(page.getByText("Latest orders")).toBeVisible();
  // That visit counted: another 7 hours is fine, more than 8 is not.
  await idle(8 * 60 + 1);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Admin sign in" })).toBeVisible();
});

test("an admin who forgot the password lands in the panel after choosing a new one", async ({ page }) => {
  const admin = await account("admin");
  const token = randomBytes(32).toString("base64url");
  await sql("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, (now() AT TIME ZONE 'utc') + interval '1 hour')", [createHash("sha256").update(token).digest("hex"), admin.id]);
  await page.goto(`/en/reset-password?token=${token}`);
  await input(page, "New password").fill("another coat 8");
  await input(page, "Type it again").fill("another coat 8");
  await button(page, "Save password").click();
  await expect(dashboard(page)).toBeVisible();
});

test("the panel fits a phone in Arabic", async ({ page }) => {
  const admin = await account("admin");
  await signIn(page, admin.email);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ar/admin");
  await expect(page.getByText("بانتظار التأكيد").filter({ visible: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a signed-in admin gets an Admin panel button in the store header", async ({ page }) => {
  const admin = await account("admin");
  await signIn(page, admin.email);
  await page.goto("/en");
  const banner = page.getByRole("banner");
  await banner.getByRole("link", { name: "Admin panel" }).filter({ visible: true }).click();
  await expect(dashboard(page)).toBeVisible();
});

test("guests and customers don't see the Admin panel button", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Admin panel" })).toHaveCount(0);
  const customer = await account("customer");
  await signIn(page, customer.email);
  await page.goto("/en");
  await expect(page.getByRole("banner").getByRole("link", { name: "My account" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Admin panel" })).toHaveCount(0);
});
