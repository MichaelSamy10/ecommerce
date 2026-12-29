import "dotenv/config";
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
