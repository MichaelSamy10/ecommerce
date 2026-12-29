import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type Email = { to: string; subject: string; html: string; text: string; tag: string };

/**
 * Sends a transactional email (S-25). There is no email service yet, so each email is written to
 * the .emails folder (one .html and one .txt file) and logged. Connecting a provider later only
 * changes this function. It never throws: a failed email must not affect the order (NFR-010).
 */
export async function sendEmail(email: Email): Promise<void> {
  try {
    const dir = path.join(process.cwd(), ".emails");
    await mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const base = path.join(dir, `${stamp}-${email.tag}`);
    await writeFile(`${base}.html`, email.html, "utf8");
    await writeFile(`${base}.txt`, `To: ${email.to}\nSubject: ${email.subject}\n\n${email.text}`, "utf8");
    console.info(`[email] ${email.tag} to ${mask(email.to)} saved to ${base}.html`);
  } catch (e) {
    console.error(`[email] could not send ${email.tag} to ${mask(email.to)}`, e);
  }
}

/** Escapes text for HTML email bodies. */
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Logs show "m***@example.com", not the shopper's full address. */
function mask(address: string): string {
  const [user, domain] = address.split("@");
  return domain ? `${user.slice(0, 1)}***@${domain}` : "***";
}
