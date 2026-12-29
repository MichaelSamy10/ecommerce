import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { button, header, input, newUser, PASSWORD, removeUser, signIn, sql, toast, type TestUser } from "./helpers";

// J-10 Reset a password (FR-019; S-15, S-16). The email itself is covered by a unit test; here its
// link is made in the database, because only a hash of the real one is stored.

let user: TestUser;
test.beforeEach(async () => {
  user = await newUser("j10");
});
test.afterEach(() => removeUser(user));

async function link(minutes: number) {
  const token = randomBytes(32).toString("base64url");
  await sql("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, (now() AT TIME ZONE 'utc') + $3 * interval '1 minute')", [
    createHash("sha256").update(token).digest("hex"),
    user.id,
    minutes,
  ]);
  return `/en/reset-password?token=${token}`;
}
const links = async () => (await sql("SELECT expires_at FROM password_resets WHERE user_id = $1", [user.id])).length;

test("asking for a link says the same with and without an account, and stops after 5", async ({ page }) => {
  await page.goto("/en/sign-in");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await button(page, "Send link").click();
  await expect(page.getByText("Fill in this field")).toBeVisible();

  await input(page, "Email").fill(`nobody-${user.email}`);
  await button(page, "Send link").click();
  await expect(page.getByText("If this email has an account, we’ve sent a link")).toBeVisible();

  await input(page, "Email").fill(user.email);
  for (let i = 1; i <= 5; i++) {
    await button(page, "Send again").click();
    await expect.poll(links).toBe(i);
  }
  await button(page, "Send again").click();
  await expect(page.getByText("If this email has an account, we’ve sent a link")).toBeVisible();
  await page.waitForTimeout(500);
  expect(await links()).toBe(5);
});

test("the link sets a new password, signs in here and signs out other browsers", async ({ page, browser }) => {
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, user.email);
  await expect(header(page2, "My account")).toBeVisible();

  const url = await link(60);
  await page.goto(url);
  await input(page, "New password").fill("a brand new one");
  await input(page, "Type it again").fill("a brand new two");
  await button(page, "Save password").click();
  await expect(page.getByText("The passwords don’t match")).toBeVisible();
  await input(page, "Type it again").fill("a brand new one");
  await button(page, "Save password").click();

  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(toast(page)).toHaveText("Your password is changed");
  await expect(page.getByRole("main")).toContainText(user.email);
  await page2.goto("/en");
  await expect(header(page2, "Sign in")).toBeVisible();

  // The link works once, the old password no longer does, and the new one does.
  await page2.goto(url);
  await expect(page2.getByRole("heading", { name: "This link has expired" })).toBeVisible();
  await page2.goto("/en/sign-in");
  await input(page2, "Email").fill(user.email);
  await input(page2, "Password").fill(PASSWORD);
  await button(page2, "Sign in").click();
  await expect(page2.getByText("Email or password is incorrect")).toBeVisible();
  await input(page2, "Password").fill("a brand new one");
  await button(page2, "Sign in").click();
  await expect(header(page2, "My account")).toBeVisible();
  await other.close();
});

test("a link older than 1 hour has expired, and offers a new one", async ({ page }) => {
  await page.goto(await link(-1));
  await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
  await page.getByRole("link", { name: "Send a new link" }).click();
  await expect(page).toHaveURL(/\/en\/forgot-password$/);
});

test("the Arabic page works too", async ({ page }) => {
  await page.goto((await link(60)).replace("/en/", "/ar/"));
  await page.getByLabel("كلمة المرور الجديدة", { exact: true }).fill("a brand new one");
  await page.getByLabel("اكتبها مرة أخرى", { exact: true }).fill("a brand new one");
  await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await expect(page).toHaveURL(/\/ar\/account$/);
});
