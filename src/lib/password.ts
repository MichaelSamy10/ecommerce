import { argon2, randomBytes, timingSafeEqual, type Argon2Parameters } from "node:crypto";

/**
 * Password hashing with Argon2id (NFR-004), built into Node. The settings are OWASP's minimum
 * (19 MB, 2 passes) and are kept in each hash, so they can be raised later without breaking old ones.
 */
const MEMORY = 19456;
const PASSES = 2;
const LANES = 1;

const derive = (p: Argon2Parameters) =>
  new Promise<Buffer>((resolve, reject) => argon2("argon2id", p, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive({ message: password, nonce: salt, parallelism: LANES, tagLength: 32, memory: MEMORY, passes: PASSES });
  return `argon2id$${MEMORY}$${PASSES}$${LANES}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, memory, passes, lanes, salt, key] = stored.split("$");
  if (kind !== "argon2id" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const got = await derive({
    message: password,
    nonce: Buffer.from(salt, "base64url"),
    parallelism: Number(lanes),
    tagLength: expected.length,
    memory: Number(memory),
    passes: Number(passes),
  });
  return timingSafeEqual(got, expected);
}
