import "server-only";

export type Email = { to: string; subject: string; html: string; text: string; tag: string };

/**
 * Sends a transactional email (S-25). No email service is connected yet, so the email is not sent:
 * one line is logged instead. Connecting a provider only changes this function. To see what the
 * emails look like, run `npm run email:dev`. It never throws: a failed email must not affect the
 * order (NFR-010).
 */
export async function sendEmail(email: Email): Promise<void> {
  try {
    console.info(`[email] ${email.tag} to ${mask(email.to)} (not sent: no email service yet) · ${email.subject}`);
  } catch (e) {
    console.error(`[email] could not send ${email.tag} to ${mask(email.to)}`, e);
  }
}

/** Logs show "m***@example.com", not the shopper's full address. */
function mask(address: string): string {
  const [user, domain] = address.split("@");
  return domain ? `${user.slice(0, 1)}***@${domain}` : "***";
}
