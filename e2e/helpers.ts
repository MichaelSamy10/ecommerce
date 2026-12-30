import "dotenv/config";
import { randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { hashPassword } from "../src/lib/password";

// Shared by the account and admin tests (from J-10).

export const sql = async (query: string, params: unknown[] = []) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
};

export const PASSWORD = "winter coat 7";
export type TestUser = { id: string; email: string };

/** An account made straight in the database. Deleting it takes its cart and sessions along. */
export async function newUser(name: string, role: "customer" | "admin" = "customer"): Promise<TestUser> {
  const email = `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  const [{ id }] = await sql(
    `INSERT INTO users (id, name, email, mobile, password_hash, language, role, updated_at)
     VALUES (gen_random_uuid()::text, 'Mariam Ahmed', $1, '01012345678', $2, 'en', $3::"UserRole", now()) RETURNING id`,
    [email, await hashPassword(PASSWORD), role],
  );
  return { id, email };
}
export const removeUser = (user: { id: string }) => sql("DELETE FROM users WHERE id = $1", [user.id]);

export type TestOrder = { id: number; number: number; token: string; mobile: string; email: string; variantId: number; total: number; gatewayRef: string };
type OrderOptions = {
  user?: TestUser;
  status?: "placed" | "confirmed" | "shipped" | "delivered";
  payment?: "cod" | "card";
  /** Paymob's transaction id for a card order: "refuse-once-…" and "down-…" make refunds fail */
  gatewayRef?: string;
  /** the floral long-sleeve dress in M is used by no other tests */
  slug?: string;
  size?: string;
  quantity?: number;
  deliveredDaysAgo?: number;
};

const STEPS = ["placed", "confirmed", "shipped", "delivered"];

/**
 * An order made straight in the database, with its stock as the site would have it: reserved until
 * it ships, off the shelf afterwards. `removeOrder` gives the stock back.
 */
export async function newOrder(o: OrderOptions = {}): Promise<TestOrder> {
  const { user, status = "placed", payment = "cod", slug = "floral-maxi-dress", size = "M", quantity = 1, deliveredDaysAgo = 1, gatewayRef = "" } = o;
  const token = randomBytes(24).toString("base64url");
  const mobile = `010${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const email = user?.email ?? `guest-${token.slice(0, 8).toLowerCase()}@example.com`;
  const [v] = await sql(
    `SELECT v.*, p.is_final_sale, p.price, p.name_en, p.name_ar FROM variants v JOIN products p ON p.id = v.product_id WHERE p.slug = $1 AND v.size = $2 ORDER BY v.colour_order LIMIT 1`,
    [slug, size],
  );
  const address = {
    name: "Omar Hassan", mobile, governorate: { ar: "الجيزة", en: "Giza" }, city: "Dokki", street: "5 Nile St", building: "9", floor: "", apartment: "", notes: "",
  };
  const subtotal = v.price * quantity;
  const [{ id, number }] = await sql(
    `INSERT INTO orders (access_token, user_id, contact_name, email, mobile, address_snapshot, governorate_id, language, subtotal, shipping_fee, total,
       payment_method, payment_status, status, placed_at, courier_tracking_no, delivered_at, updated_at)
     SELECT $1, $2, 'Omar Hassan', $3, $4, $5, z.id, 'en', $6, 6000, $6 + 6000, $7::"PaymentMethod", $8::"PaymentStatus", $9::"OrderStatus", now() AT TIME ZONE 'utc', $10, $11, now()
     FROM shipping_zones z WHERE z.code = 'giza' RETURNING id, number`,
    [token, user?.id ?? null, email, mobile, address, subtotal, payment, payment === "card" || status === "delivered" ? "paid" : "pending", status,
      STEPS.indexOf(status) >= 2 ? "TRK-1" : null, status === "delivered" ? new Date(Date.now() - deliveredDaysAgo * 86_400_000).toISOString() : null],
  );
  await sql(
    `INSERT INTO order_items (order_id, variant_id, product_id, product_name_ar, product_name_en, colour_ar, colour_en, size, sku, unit_price, quantity, is_final_sale)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [id, v.id, v.product_id, v.name_ar, v.name_en, v.colour_ar, v.colour_en, v.size, v.sku, v.price, quantity, v.is_final_sale],
  );
  const paid = gatewayRef + token;
  if (payment === "card") {
    await sql(`INSERT INTO payments (order_id, type, status, amount, reference, gateway_ref, updated_at) VALUES ($1, 'charge', 'succeeded', $2, $3, $4, now())`, [id, subtotal + 6000, `test-${token}`, paid]);
  }
  for (let i = 0; i <= STEPS.indexOf(status); i++) {
    await sql(`INSERT INTO order_events (order_id, from_status, to_status, actor) VALUES ($1, $2::"OrderStatus", $3::"OrderStatus", 'system')`, [id, STEPS[i - 1] ?? null, STEPS[i]]);
  }
  await sql(`UPDATE variants SET ${STEPS.indexOf(status) >= 2 ? "stock_on_hand = stock_on_hand - $2" : "stock_reserved = stock_reserved + $2"} WHERE id = $1`, [v.id, quantity]);
  return { id, number, token, mobile, email, variantId: v.id, total: subtotal + 6000, gatewayRef: paid };
}

export async function removeOrder(order: TestOrder) {
  const items = await sql("SELECT i.variant_id, i.quantity, o.status FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.id = $1", [order.id]);
  for (const i of items) {
    if (["placed", "confirmed", "payment_pending"].includes(i.status)) await sql("UPDATE variants SET stock_reserved = stock_reserved - $2 WHERE id = $1", [i.variant_id, i.quantity]);
    if (["shipped", "delivered"].includes(i.status)) await sql("UPDATE variants SET stock_on_hand = stock_on_hand + $2 WHERE id = $1", [i.variant_id, i.quantity]);
  }
  await sql("DELETE FROM orders WHERE id = $1", [order.id]);
}
export const statusOf = async (order: TestOrder) => (await sql("SELECT status FROM orders WHERE id = $1", [order.id]))[0].status as string;
export const stockOf = async (variantId: number) => {
  const [v] = await sql("SELECT stock_on_hand, stock_reserved FROM variants WHERE id = $1", [variantId]);
  return { onHand: v.stock_on_hand as number, reserved: v.stock_reserved as number };
};

// Next keeps the page you came from in the document, hidden: only look at what is on screen.
export const input = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).filter({ visible: true });
export const header = (page: Page, name: string) => page.getByRole("banner").getByRole("link", { name, exact: true });
export const toast = (page: Page) => page.getByTestId("toast");

export async function signIn(page: Page, email: string, next = "/", password = PASSWORD) {
  await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
  await input(page, "Email").fill(email);
  await input(page, "Password").fill(password);
  await button(page, "Sign in").click();
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" }).filter({ visible: true })).toHaveCount(0);
}

/** A product made straight in the database: one colour (Teal), sizes S and M with 4 each, one photo. The test deletes it by its name. */
export async function newProduct(name: string, status = "published") {
  const slug = name.toLowerCase().replaceAll(" ", "-");
  const [{ id }] = await sql(
    `INSERT INTO products (category_id, slug, name_en, name_ar, price, status, published_at, updated_at)
     SELECT c.id, $1, $2, 'منتج تجربة', 50000, $3::"ProductStatus", CASE WHEN $3 = 'published' THEN now() END, now() FROM categories c WHERE c.slug = 'tops' LIMIT 1 RETURNING id`,
    [slug, name, status],
  );
  await sql("INSERT INTO product_images (product_id, url, alt_en, alt_ar) VALUES ($1, '/images/products/kids-tee-teal.svg', 'x', 'x')", [id]);
  for (const [i, size] of ["S", "M"].entries()) {
    await sql("INSERT INTO variants (product_id, colour_ar, colour_en, colour_hex, size, size_order, sku, stock_on_hand) VALUES ($1, 'أزرق', 'Teal', '#0e5a52', $2, $3, $4, 4)", [id, size, i, `${slug}-${size}`.toUpperCase()]);
  }
  return { id: id as number, slug };
}
