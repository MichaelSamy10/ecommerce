import { expect, test, type Page } from "@playwright/test";
import { button, header, input, newUser, PASSWORD, removeUser, signIn, sql, toast, type TestUser } from "./helpers";

// J-11 Manage profile and addresses (FR-020; S-17, S-18, S-08). Uses the seed data: delivery to
// Giza is on, and at least one governorate is off.

let user: TestUser;
test.beforeEach(async () => {
  user = await newUser("j11");
});
test.afterEach(() => removeUser(user));

const cards = (page: Page) => page.getByRole("list", { name: "Saved addresses" }).getByRole("listitem");
async function fillAddress(page: Page, v: { name: string; city: string; mobile?: string }) {
  const form = page.getByRole("dialog");
  await form.getByLabel("Full name").fill(v.name);
  await form.getByLabel("Mobile number").fill(v.mobile ?? "01112345678");
  await form.getByLabel("Governorate").selectOption("giza");
  await form.getByLabel("City or area").fill(v.city);
  await form.getByLabel("Street").fill("5 Nile St");
  await form.getByLabel("Building").fill("9");
  await form.getByRole("button", { name: "Save address" }).click();
}

test("name, mobile and marketing emails can be changed; the email can't", async ({ page }) => {
  await signIn(page, user.email, "/account");
  await expect(input(page, "Email")).toHaveAttribute("readonly", "");
  await input(page, "Mobile number").fill("123");
  await button(page, "Save").click();
  await expect(page.getByText("Enter an 11-digit mobile number starting with 01")).toBeVisible();

  await input(page, "Full name").fill("Mona Adel");
  await input(page, "Mobile number").fill("٠١٢٢٢٣٣٤٤٥٥");
  await page.getByRole("checkbox", { name: /Email me/ }).check();
  await button(page, "Save").click();
  await expect(toast(page)).toHaveText("Saved");
  const [row] = await sql("SELECT name, mobile, marketing_opt_in FROM users WHERE id = $1", [user.id]);
  expect(row).toEqual({ name: "Mona Adel", mobile: "01222334455", marketing_opt_in: true });
});

test("changing the password needs the current one and signs out other browsers", async ({ page, browser }) => {
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, user.email);
  await signIn(page, user.email, "/account");
  await input(page, "Current password").fill("not this one");
  await input(page, "New password").fill("a brand new one");
  await input(page, "Type it again").fill("a brand new one");
  await button(page, "Change password").click();
  await expect(page.getByText("This isn’t your current password")).toBeVisible();
  await input(page, "Current password").fill(PASSWORD);
  await button(page, "Change password").click();
  await expect(toast(page)).toHaveText("Your password is changed");
  await expect(input(page, "Current password")).toHaveValue("");

  await page.reload();
  await expect(header(page, "My account")).toBeVisible();
  await page2.goto("/en");
  await expect(header(page2, "Sign in")).toBeVisible();
  await other.close();
});

test("addresses can be added, edited, made default and deleted", async ({ page }) => {
  await signIn(page, user.email, "/account/addresses");
  await expect(page.getByText("No saved addresses")).toBeVisible();
  await button(page, "Add address").click();
  await fillAddress(page, { name: "Home", city: "Dokki", mobile: "0111" });
  await expect(page.getByRole("dialog").getByText("Enter an 11-digit mobile number starting with 01")).toBeVisible();
  await fillAddress(page, { name: "Home", city: "Dokki" });
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first()).toContainText("Default");

  await button(page, "Add address").click();
  await fillAddress(page, { name: "Work", city: "Haram" });
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).filter({ hasText: "Work" })).not.toContainText("Default");
  await cards(page).filter({ hasText: "Work" }).getByRole("button", { name: "Set as default" }).click();
  await expect(cards(page).first()).toContainText("Work");
  await expect(cards(page).getByText("Default", { exact: true })).toHaveCount(1);

  await page.getByRole("button", { name: "Edit the address of Work" }).click();
  await page.getByRole("dialog").getByLabel("City or area").fill("Mohandessin");
  await page.getByRole("dialog").getByRole("button", { name: "Save address" }).click();
  await expect(cards(page).first()).toContainText("Mohandessin");

  // Deleting asks first; the address left becomes the default.
  await page.getByRole("button", { name: "Delete the address of Work" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Delete the address of Work" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete address" }).click();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first()).toContainText("Default");
});

test("checkout starts with the default address, and another can be picked", async ({ page }) => {
  await sql(
    `INSERT INTO addresses (user_id, recipient_name, mobile, governorate_id, city_area, street, building, is_default)
     SELECT $1, n, '01112345678', z.id, c, '5 Nile St', '9', d FROM shipping_zones z,
       (VALUES ('Home', 'Dokki', false), ('Work', 'Haram', true)) AS a(n, c, d) WHERE z.code = 'giza'`,
    [user.id],
  );
  await signIn(page, user.email, "/p/mens-linen-shirt");
  await page.getByRole("group", { name: "Size" }).getByRole("button", { name: "L", exact: true }).click();
  await button(page, "Add to cart").click();
  await expect(page.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
  await page.goto("/en/checkout");

  await expect(page.getByRole("radio", { name: /Work/ })).toBeChecked();
  await expect(input(page, "City or area")).toHaveValue("Haram");
  await expect(input(page, "Email")).toHaveValue(user.email);
  await page.getByRole("radio", { name: /Home/ }).check();
  await expect(input(page, "City or area")).toHaveValue("Dokki");
  await page.getByRole("radio", { name: "Another address" }).check();
  await expect(input(page, "City or area")).toHaveValue("");
  await expect(input(page, "Full name")).toHaveValue("Mariam Ahmed");
  await page.getByRole("radio", { name: /Home/ }).check();
  await button(page, "Continue to payment").click();
  await expect(page).toHaveURL(/\/en\/checkout\/review$/);
  await expect(page.getByRole("main")).toContainText("Dokki");
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the Arabic address form fits a phone", async ({ page }) => {
    await signIn(page, user.email);
    await page.goto("/ar/account/addresses");
    await page.getByRole("button", { name: "إضافة عنوان" }).click();
    await expect(page.getByRole("dialog").getByLabel("المحافظة")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});
