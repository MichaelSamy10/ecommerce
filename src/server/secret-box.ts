import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Encrypts what must not be readable in a copy of the database (NFR-006): refund bank and wallet
// numbers. AES-256-GCM with DATA_KEY, 32 random bytes in base64, kept outside the database.

function key(): Buffer {
  const k = Buffer.from(process.env.DATA_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("DATA_KEY is not set (32 random bytes in base64): refund accounts can't be saved or read");
  return k;
}

export function seal(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function unseal(sealed: string): string {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1") throw new Error("Unknown encryption");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
