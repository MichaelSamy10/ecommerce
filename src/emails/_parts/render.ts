import type { ReactElement } from "react";
import { render } from "react-email";

/**
 * An email as HTML plus a plain-text copy (for mail apps that show text only). The text keeps the
 * headings' own capitals and leaves out the product photos.
 */
export async function renderEmail(email: ReactElement): Promise<{ html: string; text: string }> {
  const [html, text] = await Promise.all([
    render(email),
    render(email, {
      plainText: true,
      htmlToTextOptions: {
        selectors: [
          { selector: "h1", options: { uppercase: false } },
          { selector: "img", format: "skip" },
        ],
      },
    }),
  ]);
  return { html, text };
}
