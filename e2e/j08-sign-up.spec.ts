import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

// J-08 Sign up (FR-018, FR-025, FR-037; S-14, S-11, S-01). Uses the seed data. Orders buy the pleated
// chiffon dress in S. Each test removes its accounts and orders, and gives back their stock.

const sql = async (query: string, params: unknown[] = []) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
};

const emails: string[] = [];
function newEmail(name: string) {
  const email = `j08-${name}-${Date.now()}@example.com`;
  emails.push(email);
  return email;
}
test.afterEach(async () => {
  while (emails.length) {
    const email = emails.pop()!;
    const items = await sql("SELECT i.variant_id, i.quantity FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.email = $1", [email]);
    for (const i of items) await sql("UPDATE variants SET stock_reserved = stock_reserved - $2 WHERE id = $1", [i.variant_id, i.quantity]);
    await sql("DELETE FROM orders WHERE email = $1", [email]);
    await sql("DELETE FROM users WHERE email = $1", [email]);
  }
});

const PASSWORD = "winter coat 7";
const userOf = async (email: string) => (await sql("SELECT * FROM users WHERE email = $1", [email]))[0];
const toast = (page: Page) => page.getByTestId("toast");
// Next keeps the page you came from in the document, hidden: only look at fields on screen.
const input = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
const submit = (page: Page) => page.getByRole("button", { name: "Create account" }).click();

async function fill(page: Page, v: { name?: string; email: string; mobile?: string; password?: string }) {
  await input(page, "Full name").fill(v.name ?? "Mariam Ahmed");
  await input(page, "Email").fill(v.email);
  await input(page, "Mobile number").fill(v.mobile ?? "01012345678");
  await input(page, "Password").fill(v.password ?? PASSWORD);
}

async function addDress(page: Page) {
  await page.goto("/en/p/pleated-chiffon-dress");
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: "S", exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
}

async function placeOrder(page: Page, email: string) {
  await input(page, "Full name").fill("Omar Hassan");
  await input(page, "Mobile number").fill("01112345678");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Governorate").selectOption("giza");
  await page.getByLabel("City or area").fill("Dokki");
  await page.getByLabel("Street").fill("5 Nile St");
  await page.getByLabel("Building").fill("9");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByTestId("confirmation-heading")).toHaveText("Thank you, we’ve got your order");
}

test("signing up from the header returns to the same page, signed in, with the cart kept", async ({ page }) => {
  const email = newEmail("header");
  await addDress(page);
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await page.getByRole("main").getByRole("link", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Email me/ })).not.toBeChecked();

  await fill(page, { email: email.toUpperCase() });
  const password = input(page, "Password");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await submit(page);

  await expect(page).toHaveURL(/\/en\/p\/pleated-chiffon-dress/);
  await expect(toast(page)).toHaveText("Welcome to Daily Wear! Your account is ready.");
  await expect(page.getByRole("banner").getByRole("link", { name: "Cart, 1 item" })).toBeVisible();

  // Nothing of the password is left in the page.
  expect(await page.locator('input[name="password"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value).join(""))).toBe("");

  // The password is stored only as an Argon2id hash, and the session only as a hash of its token.
  const user = await userOf(email);
  expect(user).toMatchObject({ name: "Mariam Ahmed", mobile: "01012345678", language: "en", marketing_opt_in: false, role: "customer" });
  expect(user.password_hash).toMatch(/^argon2id\$/);
  const cookie = (await page.context().cookies()).find((c) => c.name === "dw_session")!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  const [session] = await sql("SELECT token_hash FROM sessions WHERE user_id = $1", [user.id]);
  expect(session.token_hash).not.toBe(cookie.value);

  // The account page shows the details; signing out ends the session. The cart stays on the account (J-09).
  await page.getByRole("banner").getByRole("link", { name: "My account" }).click();
  await expect(page.getByRole("main")).toContainText(email);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Cart", exact: true })).toBeVisible();
  expect(await sql("SELECT id FROM carts WHERE user_id = $1", [user.id])).toHaveLength(1);
  expect(await sql("SELECT id FROM sessions WHERE user_id = $1", [user.id])).toHaveLength(0);
});

test("mistakes are shown next to the field, and an email can only be used once", async ({ page, browser }) => {
  const email = newEmail("taken");
  await page.goto("/en/sign-up");
  await submit(page);
  await expect(input(page, "Full name")).toBeFocused();
  await expect(page.getByText("Fill in this field")).toHaveCount(4);

  await fill(page, { email, password: "short" });
  await submit(page);
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  expect(await userOf(email)).toBeUndefined();

  await input(page, "Password").fill(PASSWORD);
  await submit(page);
  await expect(page).toHaveURL(/\/en$/);
  const first = await userOf(email);

  const other = await browser.newContext();
  const page2 = await other.newPage();
  await page2.goto("/en/sign-up");
  await fill(page2, { name: "Someone Else", email });
  await submit(page2);
  await expect(page2.getByText("An account with this email exists.")).toBeVisible();
  await expect(page2.locator("form span").getByRole("link", { name: "Sign in" })).toBeVisible();
  expect((await userOf(email)).password_hash).toBe(first.password_hash);
  expect((await other.cookies()).some((c) => c.name === "dw_session")).toBe(false);
  await other.close();
});

test("after a guest order, Save your details fills in the form and puts the order on the account", async ({ page }) => {
  const email = newEmail("order");
  await addDress(page);
  await page.goto("/en/checkout");
  await placeOrder(page, email);
  const confirmation = page.url();

  await page.getByRole("main").getByRole("link", { name: "Create account" }).click();
  await expect(input(page, "Full name")).toHaveValue("Omar Hassan");
  await expect(input(page, "Email")).toHaveValue(email);
  await expect(input(page, "Mobile number")).toHaveValue("01112345678");
  await input(page, "Password").fill(PASSWORD);
  await submit(page);

  await expect(page).toHaveURL(confirmation);
  await expect(toast(page)).toContainText("Your account is ready.");
  await expect(page.getByText("Save your details for a faster checkout next time")).toBeHidden();
  const [order] = await sql("SELECT user_id FROM orders WHERE email = $1", [email]);
  expect(order.user_id).toBe((await userOf(email)).id);
});

test("a signed-in customer isn't asked to check out as a guest, and the order goes on the account", async ({ page }) => {
  const email = newEmail("customer");
  await page.goto("/en/sign-up?next=/cart");
  await fill(page, { email });
  await submit(page);
  await expect(page).toHaveURL(/\/en\/cart$/);

  await addDress(page);
  await page.goto("/en/checkout");
  await expect(input(page, "Full name")).toBeVisible();
  await expect(page.getByText("Continue as guest")).toBeHidden();
  await placeOrder(page, email);
  const [order] = await sql("SELECT user_id FROM orders WHERE email = $1", [email]);
  expect(order.user_id).toBe((await userOf(email)).id);
});

test("signing up works in Arabic, with the marketing box ticked", async ({ page }) => {
  const email = newEmail("arabic");
  await page.goto("/ar/sign-up");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("الاسم").fill("مريم أحمد");
  await page.getByLabel("البريد الإلكتروني", { exact: true }).fill(email);
  await page.getByLabel(/الموبايل/).fill("٠١٠١٢٣٤٥٦٧٨");
  await page.getByLabel("كلمة المرور", { exact: true }).fill(PASSWORD);
  // The password reads left to right, so its Show button is on the right, clear of the text.
  const box = (await page.getByLabel("كلمة المرور", { exact: true }).boundingBox())!;
  const show = (await page.getByRole("button", { name: "إظهار كلمة المرور" }).boundingBox())!;
  expect(show.x).toBeGreaterThan(box.x + box.width / 2);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page).toHaveURL(/\/ar$/);
  await expect(toast(page)).toHaveText("أهلًا بك في Daily Wear! حسابك جاهز.");
  expect(await userOf(email)).toMatchObject({ name: "مريم أحمد", mobile: "01012345678", language: "ar", marketing_opt_in: true });
});

test("a link can't send a new customer to another site", async ({ page }) => {
  const email = newEmail("next");
  await page.goto("/en/sign-up?next=//evil.example/login");
  await fill(page, { email });
  await submit(page);
  await expect(toast(page)).toContainText("Welcome to Daily Wear!");
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/en$/);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the menu opens Sign in, then Create account, and closes", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Sign in" }).click();
    await page.getByRole("main").getByRole("link", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});
