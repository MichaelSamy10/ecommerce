import "server-only";
import { Resend } from "resend";

export type Email = { to: string; subject: string; html: string; text: string; tag: string };

// Resend's shared test address works without a domain, but only delivers to the address the Resend
// account was made with. Set EMAIL_FROM (e.g. "Daily Wear <orders@yourdomain>") once a domain is
// verified in Resend, and every shopper gets their emails.
const from = process.env.EMAIL_FROM ?? "Daily Wear <onboarding@resend.dev>";
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/**
 * Sends a transactional email (S-25) through Resend. Without RESEND_API_KEY (e.g. in tests) the
 * email is only logged. The tag doubles as Resend's idempotency key, so a retry can't send the same
 * email twice. It never throws: a failed email must not affect the order (NFR-010).
 */
export async function sendEmail(email: Email): Promise<void> {
  if (!resend) {
    console.info(`[email] ${email.tag} to ${mask(email.to)} (not sent: RESEND_API_KEY is not set) · ${email.subject}`);
    return;
  }
  try {
    const { data, error } = await resend.emails.send(
      { from, to: email.to, subject: email.subject, html: email.html, text: email.text },
      { idempotencyKey: email.tag },
    );
    if (error) console.error(`[email] ${email.tag} to ${mask(email.to)} failed: ${error.name}: ${error.message}`);
    else console.info(`[email] ${email.tag} sent to ${mask(email.to)} (Resend id ${data?.id})`);
  } catch (e) {
    console.error(`[email] could not send ${email.tag} to ${mask(email.to)}`, e);
  }
}

/** Logs show "m***@example.com", not the shopper's full address. */
function mask(address: string): string {
  const [user, domain] = address.split("@");
  return domain ? `${user.slice(0, 1)}***@${domain}` : "***";
}
