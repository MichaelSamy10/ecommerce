import { expect, test, type Page } from "@playwright/test";
import { button, newProduct, newUser, removeUser, signIn, sql, toast, type TestUser } from "./helpers";

// J-22 Change store settings (FR-013, FR-032; S-35). Settings are shared by every test, so these only
// change what no other test uses (Red Sea, New Valley, the contact details), and put it all back.
// Payment methods are only checked, never turned off: the checkout tests need both.

test.describe.configure({ mode: "serial" });

let admin: TestUser;
let saved: { zones: { code: string; fee: number; is_active: boolean }[]; store: Record<string, unknown> };
test.beforeEach(async ({ page }) => {
  admin = await newUser("j22", "admin");
  saved = {
    zones: await sql("SELECT code, fee, is_active FROM shipping_zones WHERE code IN ('red-sea', 'new-valley')"),
    store: (await sql("SELECT phone, email, address_en, address_ar, social_links FROM store_settings WHERE id = 1"))[0],
  };
  await signIn(page, admin.email);
});
test.afterEach(async () => {
  for (const z of saved.zones) await sql("UPDATE shipping_zones SET fee = $2, is_active = $3 WHERE code = $1", [z.code, z.fee, z.is_active]);
  const s = saved.store;
  await sql("UPDATE store_settings SET phone = $1, email = $2, address_en = $3, address_ar = $4, social_links = $5 WHERE id = 1", [s.phone, s.email, s.address_en, s.address_ar, s.social_links]);
  await removeUser(admin);
});

const zone = async (code: string) => (await sql("SELECT fee, is_active FROM shipping_zones WHERE code = $1", [code]))[0];
const text = (page: Page, t: string | RegExp) => page.getByText(t).filter({ visible: true }).first();

test("a new fee and delivery turned off are saved, and checkout shows them", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/en/admin");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/en\/admin\/settings$/);

  const fee = page.getByLabel("Fee for Red Sea");
  await fee.fill("-5");
  await button(page, "Save").click();
  await expect(text(page, "A fee can’t be negative")).toBeVisible();
  expect(await zone("red-sea")).toMatchObject({ fee: saved.zones.find((z) => z.code === "red-sea")!.fee });

  await fee.fill("123.50");
  await page.getByLabel("Deliver to New Valley").uncheck();
  await button(page, "Save").click();
  await expect(toast(page)).toHaveText("Settings saved");
  expect(await zone("red-sea")).toEqual({ fee: 12350, is_active: true });
  expect(await zone("new-valley")).toEqual({ fee: saved.zones.find((z) => z.code === "new-valley")!.fee, is_active: false });

  // The store's checkout uses them at once.
  const product = await newProduct(`Tee j22 ${Math.random().toString(36).slice(2, 8)}`);
  try {
    await page.goto(`/en/p/${product.slug}`);
    await page.getByRole("group", { name: "Size" }).getByRole("button", { name: "S", exact: true }).click();
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByRole("status").filter({ hasText: /Added to cart/ })).toBeVisible();
    await page.goto("/en/checkout");
    await expect(page.getByRole("option", { name: "New Valley (no delivery yet)" })).toBeAttached();
  } finally {
    await sql("DELETE FROM products WHERE id = $1", [product.id]);
  }
});

test("both payment methods can't be turned off", async ({ page }) => {
  const before = (await sql("SELECT cod_enabled, card_enabled, cod_limit FROM store_settings WHERE id = 1"))[0];
  await page.goto("/en/admin/settings?tab=payments");
  await page.getByRole("checkbox", { name: /^Cash on delivery/ }).uncheck();
  await page.getByRole("checkbox", { name: /^Card/ }).uncheck();
  await button(page, "Save").click();
  await expect(text(page, "At least one payment method must be on")).toBeVisible();
  expect((await sql("SELECT cod_enabled, card_enabled, cod_limit FROM store_settings WHERE id = 1"))[0]).toEqual(before);

  // Put back as it was: saving unchanged values works.
  await page.getByRole("checkbox", { name: /^Cash on delivery/ }).check();
  await page.getByRole("checkbox", { name: /^Card/ }).check();
  await button(page, "Save").click();
  await expect(toast(page)).toHaveText("Settings saved");
  expect((await sql("SELECT cod_enabled, card_enabled, cod_limit FROM store_settings WHERE id = 1"))[0]).toEqual(before);
});

test("store contact details show in the footer; a wrong link is refused", async ({ page }) => {
  await page.goto("/en/admin/settings?tab=store");
  await page.getByLabel(/^Phone/).fill("02 2345 6789");
  await page.getByLabel(/^Email/).fill("Hello@DailyWear.example");
  await page.getByLabel(/^Instagram/).fill("https://example.com/dailywear");
  await button(page, "Save").click();
  await expect(text(page, "Enter the full link, e.g. https://www.instagram.com/yourstore")).toBeVisible();

  await page.getByLabel(/^Instagram/).fill("https://www.instagram.com/dailywear");
  await button(page, "Save").click();
  await expect(toast(page)).toHaveText("Settings saved");

  await page.goto("/en");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "0223456789" })).toHaveAttribute("href", "tel:0223456789");
  await expect(footer.getByRole("link", { name: "hello@dailywear.example" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://www.instagram.com/dailywear");
  // Every page shows them, the prerendered ones too.
  for (const path of ["/en/c/women", "/en/c/women/dresses", "/ar/new"]) {
    await page.goto(path);
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "0223456789" })).toBeVisible();
  }
});
