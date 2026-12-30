import "dotenv/config";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Client } from "pg";
import { hashPassword } from "../src/lib/password";

// J-09 Sign in (FR-010, FR-018; S-13, S-07). Uses the seed data: the linen trousers have 2 of L, the
// men's linen shirt is in stock. One test pays for a denim jacket in L at the fake Paymob, and gives
// back its stock. Each test makes its own accounts and removes them.

const sql = async (query: string, params: unknown[] = []) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
};

const PASSWORD = "winter coat 7";
const ids: string[] = [];
async function newUser(name: string) {
  const email = `j09-${name}-${Date.now()}@example.com`;
  const [{ id }] = await sql(
    `INSERT INTO users (id, name, email, mobile, password_hash, language, updated_at)
     VALUES (gen_random_uuid()::text, 'Mariam Ahmed', $1, '01012345678', $2, 'en', now()) RETURNING id`,
    [email, await hashPassword(PASSWORD)],
  );
  ids.push(id);
  return { id: id as string, email };
}
// Carts and sessions go with the account.
test.afterEach(async () => {
  while (ids.length) await sql("DELETE FROM users WHERE id = $1", [ids.pop()]);
});

const DRESS = "/en/p/tie-waist-linen-trousers";
const SHIRT = "/en/p/mens-linen-shirt";
async function add(page: Page, path: string, size: string, times = 1) {
  await page.goto(path);
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: size, exact: true }).click();
  for (let i = 1; i < times; i++) await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
}

// Next keeps the page you came from in the document, hidden: only look at fields on screen.
const input = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
const alert = (page: Page) => page.locator("form [role=alert]").filter({ visible: true });
const lines = (page: Page) => page.getByRole("list", { name: "Items in your cart" }).getByRole("listitem");
const header = (page: Page, name: string) => page.getByRole("banner").getByRole("link", { name, exact: true });
async function signIn(page: Page, email: string, password = PASSWORD) {
  // Checkout has an Email field too: wait until the sign-in page has opened.
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await input(page, "Email").fill(email);
  await input(page, "Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
const cookie = async (context: BrowserContext, name: string) => (await context.cookies()).find((c) => c.name === name);

test("signing in from the header returns to the same page, and the cart moves to the account", async ({ page, browser }) => {
  const user = await newUser("header");
  await add(page, SHIRT, "L");
  await header(page, "Sign in").click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(page, user.email.toUpperCase());

  await expect(page).toHaveURL(/\/en\/p\/mens-linen-shirt/);
  await expect(page.getByTestId("toast")).toHaveText("You’re signed in. Welcome back!");
  await expect(header(page, "My account")).toBeVisible();
  await expect(header(page, "Cart, 1 item")).toBeVisible();
  expect(await page.locator('input[name="password"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value).join(""))).toBe("");
  expect(await cookie(page.context(), "dw_cart")).toBeUndefined();

  // The same cart on another device, where changing it works too.
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await page2.goto("/en/sign-in?next=/cart");
  await signIn(page2, user.email);
  await expect(page2).toHaveURL(/\/en\/cart$/);
  await expect(lines(page2)).toHaveCount(1);
  await add(page2, DRESS, "M");
  await page.goto("/en/cart");
  await expect(lines(page)).toHaveCount(2);

  // Signed out, this browser no longer shows the customer's cart.
  await page.goto("/en/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(header(page, "Sign in")).toBeVisible();
  await expect(header(page, "Cart")).toBeVisible();
  await other.close();
});

test("a customer with an empty cart can add items, change them and remove them", async ({ page }) => {
  const user = await newUser("empty");
  await page.goto("/en/sign-in");
  await signIn(page, user.email);
  await expect(page).toHaveURL(/\/en$/);
  await add(page, SHIRT, "L");
  await page.goto("/en/cart");
  await lines(page).getByRole("button", { name: /Increase quantity/ }).click();
  await expect(header(page, "Cart, 2 items")).toBeVisible();
  await lines(page).getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
});

test("a guest cart joins the saved one: both items stay, quantities add up, and stock is the limit", async ({ page }) => {
  // Saved on the account earlier: 2 linen trousers in L and a shirt in L.
  const user = await newUser("merge");
  const [cart] = await sql("INSERT INTO carts (guest_token, user_id, updated_at) VALUES ($1, $2, now()) RETURNING id", [
    user.id.replaceAll("-", ""),
    user.id,
  ]);
  for (const [slug, quantity] of [["tie-waist-linen-trousers", 2], ["mens-linen-shirt", 1]]) {
    await sql(
      `INSERT INTO cart_items (cart_id, variant_id, quantity, unit_price)
       SELECT $1, v.id, $3, p.price FROM variants v JOIN products p ON p.id = v.product_id
       WHERE p.slug = $2 AND v.size = 'L' ORDER BY v.colour_order LIMIT 1`,
      [cart.id, slug, quantity],
    );
  }

  await add(page, DRESS, "L");
  await add(page, SHIRT, "M");
  await page.goto("/en/checkout");
  await page.getByRole("main").getByRole("link", { name: "Sign in" }).click();
  await signIn(page, user.email);

  // Back to checkout, but 3 dresses were asked for and 2 are left: the cart says so first.
  await expect(page).toHaveURL(/\/en\/cart$/);
  await expect(page.getByTestId("toast")).toHaveText("Welcome back! The items you saved earlier are in your cart too.");
  await expect(lines(page)).toHaveCount(3);
  await expect(page.getByText("Only 2 left, so we lowered the quantity from 3")).toBeVisible();
  // The message stays when the page is opened again.
  await page.reload();
  await expect(page.getByText("Only 2 left, so we lowered the quantity from 3")).toBeVisible();
  const saved = await sql(
    "SELECT i.quantity FROM cart_items i JOIN carts c ON c.id = i.cart_id WHERE c.user_id = $1 ORDER BY i.quantity",
    [user.id],
  );
  expect(saved.map((r) => r.quantity)).toEqual([1, 1, 2]);
  await page.goto("/en/checkout");
  await expect(input(page, "Full name")).toBeVisible();
});

test("a card payment started as a guest takes its items out of the account's cart once paid", async ({ page, browser }) => {
  const user = await newUser("payment");
  await add(page, SHIRT, "L");
  await page.goto("/en/sign-in");
  await signIn(page, user.email);
  await expect(header(page, "My account")).toBeVisible();

  const other = await browser.newContext();
  const guest = await other.newPage();
  await add(guest, "/en/p/mens-denim-jacket", "L");
  await guest.goto("/en/checkout");
  await input(guest, "Full name").fill("Mariam Ahmed");
  await input(guest, "Mobile number").fill("01012345678");
  await guest.getByLabel("Email").fill(user.email);
  await guest.getByLabel("Governorate").selectOption("giza");
  await guest.getByLabel("City or area").fill("Dokki");
  await guest.getByLabel("Street").fill("5 Nile St");
  await guest.getByLabel("Building").fill("9");
  await guest.getByRole("button", { name: "Continue to payment" }).click();
  await guest.getByRole("radio", { name: /Card/ }).check();
  await guest.getByRole("button", { name: "Pay now" }).click();
  const pay = guest.getByRole("link", { name: "Pay", exact: true });
  await expect(pay).toBeVisible();
  try {
    // With the payment page still open, the shopper signs in in another tab.
    const tab = await other.newPage();
    await tab.goto("/en/sign-in");
    await signIn(tab, user.email);
    await expect(header(tab, "Cart, 2 items")).toBeVisible();

    await pay.click();
    await expect(guest.getByTestId("confirmation-heading")).toHaveText("Thank you, we’ve got your order");
    await tab.goto("/en/cart");
    await expect(lines(tab)).toHaveCount(1);
    await expect(lines(tab)).toContainText("Size L");
  } finally {
    await sql(
      `UPDATE variants v SET stock_reserved = stock_reserved - i.quantity FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE i.variant_id = v.id AND o.email = $1 AND o.status <> 'cancelled'`,
      [user.email],
    );
    await sql("DELETE FROM orders WHERE email = $1", [user.email]);
  }
  await other.close();
});

test("wrong details never say which one is wrong, and the sixth try is paused", async ({ page }) => {
  const user = await newUser("wrong");
  await page.goto("/en/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(input(page, "Email")).toBeFocused();
  await expect(page.getByText("Fill in this field")).toHaveCount(2);

  await signIn(page, `nobody-${user.email}`);
  await expect(alert(page)).toHaveText("Email or password is incorrect");
  for (let i = 1; i <= 5; i++) {
    await signIn(page, user.email, `wrong ${i}`);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
    await expect(alert(page)).toHaveText("Email or password is incorrect");
  }
  // Even the right password has to wait now.
  await signIn(page, user.email);
  await expect(alert(page)).toHaveText(/^Too many tries\. You can try again in 15 minutes\.$/);
  expect(await cookie(page.context(), "dw_session")).toBeUndefined();

  // 15 minutes later it works again.
  await sql(
    `UPDATE sign_in_attempts SET paused_until = paused_until - interval '16 minutes',
       tries = ARRAY(SELECT t - interval '16 minutes' FROM unnest(tries) t)
     WHERE key = 'sign-in:' || encode(sha256($1::bytea), 'hex')`,
    [user.email],
  );
  await signIn(page, user.email);
  await expect(header(page, "My account")).toBeVisible();
  expect(await sql("SELECT key FROM sign_in_attempts WHERE key = 'sign-in:' || encode(sha256($1::bytea), 'hex')", [user.email])).toHaveLength(0);
});

test("My account asks a guest to sign in first, and Create account keeps the way back", async ({ page }) => {
  const user = await newUser("account");
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/sign-in\?next=/);
  const create = page.getByRole("main").getByRole("link", { name: "Create account" });
  expect(new URL((await create.getAttribute("href"))!, "http://x").searchParams.get("next")).toBe("/account");
  await signIn(page, user.email);
  await expect(input(page, "Email")).toHaveValue(user.email);
});

test("an email and password filled in before the page is ready are kept", async ({ page }) => {
  const user = await newUser("early");
  // Hold back the scripts, as on a slow phone, while a password manager fills in the form.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/en/sign-in", { waitUntil: "commit" });
  await input(page, "Email").fill(user.email);
  await input(page, "Password").fill(PASSWORD);
  release();
  await page.waitForLoadState("networkidle");
  await expect(input(page, "Email")).toHaveValue(user.email);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(header(page, "My account")).toBeVisible();
});

test("a link can't send a customer to another site", async ({ page }) => {
  const user = await newUser("next");
  await page.goto("/en/sign-in?next=//evil.example/login");
  await signIn(page, user.email);
  await expect(header(page, "My account")).toBeVisible();
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/en$/);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("signing in works in Arabic", async ({ page }) => {
    const user = await newUser("arabic");
    await page.goto("/ar/sign-in");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.getByLabel("البريد الإلكتروني", { exact: true }).fill(user.email);
    await page.getByLabel("كلمة المرور", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
    await expect(alert(page)).toHaveText("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByLabel("كلمة المرور", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
    await expect(page).toHaveURL(/\/ar$/);
    await expect(page.getByTestId("toast")).toHaveText("تم تسجيل دخولك. أهلًا بعودتك!");
  });
});
