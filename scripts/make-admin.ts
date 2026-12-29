// npm run admin:add -- owner@example.com "Owner name"
// Makes an admin account, or turns an existing account into one. No password is asked or shown:
// the admin then uses "Forgot password?" on /admin to choose one from the emailed link (J-17).
// Works on the database in DATABASE_URL (your PC's, unless it is set to another one).
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { hashPassword } from "../src/lib/password";

const [email = "", name = "Store admin"] = process.argv.slice(2);
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:add -- owner@example.com "Owner name"');
  process.exit(1);
}

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query(
      `INSERT INTO users (id, name, email, mobile, password_hash, language, role, updated_at)
       VALUES (gen_random_uuid()::text, $1, $2, '', $3, 'en', 'admin', now())
       ON CONFLICT (email) DO UPDATE SET role = 'admin', updated_at = now()
       RETURNING (xmax = 0) AS created`,
      [name, email.toLowerCase(), await hashPassword(randomBytes(32).toString("base64url"))],
    );
    console.log(`${rows[0].created ? "Admin account created" : "This account is now an admin"} on ${new URL(url).host}.`);
    console.log(rows[0].created ? 'Open /admin and use "Forgot password?" to choose a password.' : "Sign in at /admin with its usual password.");
  } finally {
    await client.end();
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
