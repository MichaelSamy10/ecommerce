# Order emails with React Email

Branch `feature/order-emails` · PRD: FR-025, S-25

## What's new

- **The emails are built with [React Email](https://react.email)**: React components that turn into HTML that works in Gmail, Outlook and phone mail apps, plus a plain-text copy.
- **Order confirmation** to the shopper, in the language they ordered in (English, or Arabic right to left):
  - "Daily Wear" at the top, a green tick, "Hi Mariam Ahmed," and "Thank you, we've got your order" with the order number.
  - **What happens next**, in three numbered steps: we call you on 010… to confirm, we ship in 2–5 working days, you pay the courier the total in cash.
  - **Your order**: each item with its photo in the colour bought, name, colour, size, quantity and price; then subtotal, delivery fee and total.
  - **Deliver to** and **Payment** (cash on delivery), and a **View your order** button that opens the order page.
  - Footer: how to reach the store (its phone, once set in Settings) and why the email was sent.
- **New-order alert** to the store, in English, laid out for staff:
  - the order number;
  - the customer, with tap-to-call phone and email links, and the address;
  - each item with photo, colour, size and SKU;
  - the total to collect, and when it was placed (Cairo time).
- **Emails are sent through [Resend](https://resend.com).** The key is `RESEND_API_KEY` in `.env.local` (never committed). The terminal logs each one: `[email] order-100072 sent to m***@gmail.com (Resend id …)`, or the reason it failed. Without the key (and in the browser tests) emails are only logged. The `.emails/` folder is gone.
- **Sender**: `Daily Wear <onboarding@resend.dev>`, Resend's test address. It only delivers to the Gmail the Resend account was made with. Once a domain is verified in Resend, set `EMAIL_FROM="Daily Wear <orders@yourdomain>"` in `.env.local` and every shopper gets their emails.
- **Preview**: `npm run email:dev` opens http://localhost:3002 with every email (English, Arabic and the store alert) filled with sample data. Product photos load from your dev server on port 3001, so start that first.
- **Photos in emails**: Gmail and Outlook don't show SVG images, and the sample product images are SVG. So the emails use PNG copies in `public/images/email/products/`, made by `npm run email:images`. Run it again if you add SVG product images.

## Try it

1. Start the dev server (`npm.cmd run dev`, port 3001), then in a second terminal run `npm.cmd run email:dev`.
2. Open http://localhost:3002 and pick an email on the left. The toolbar switches between desktop and mobile widths, and can show the HTML and the plain text.
3. Place an order on the site. The dev server's terminal shows the `[email]` line for it.

If an edit to a template doesn't show in the preview, stop `email:dev` and start it again.

## New files

| File | What it is |
|---|---|
| [src/emails/order-confirmation.tsx](../src/emails/order-confirmation.tsx) | The order confirmation, with its sample data for the preview |
| [src/emails/order-confirmation-ar.tsx](../src/emails/order-confirmation-ar.tsx) | The same email with Arabic sample data, for the preview only |
| [src/emails/store-order-alert.tsx](../src/emails/store-order-alert.tsx) | The new-order alert to the store |
| [src/emails/_parts/Shell.tsx](../src/emails/_parts/Shell.tsx) | The frame every email shares: colours, fonts, header, white card, footer |
| [src/emails/_parts/render.ts](../src/emails/_parts/render.ts) | Turns an email into HTML plus plain text |
| [src/emails/_tests/emails.test.tsx](../src/emails/_tests/emails.test.tsx) | 7 unit tests: content in both languages, plain text, the shopper's input made safe, the store alert, photo addresses |
| [src/lib/email-images.ts](../src/lib/email-images.ts) | The full address of a product photo for an email (PNG copy for SVG images) |
| [scripts/email-images.mjs](../scripts/email-images.mjs) | `npm run email:images`: makes the PNG copies |
| `public/images/email/products/` | The 15 PNG copies (76 KB in all) |

Folders starting with `_` are not listed in the preview.

## Changed

| File | Change |
|---|---|
| [src/server/order-emails.tsx](../src/server/order-emails.tsx) | Fills the templates from the order (renamed from `.ts`) |
| [src/server/email.ts](../src/server/email.ts) | Sends through Resend (one send per order email, even on retries); only logs without a key |
| [playwright.config.ts](../playwright.config.ts) | Browser tests run without the Resend key, so their orders send nothing |
| `messages/*.json` | The `email` section has the new texts in both languages |
| `package.json` | `react-email`, `resend`, and `@react-email/ui` (preview, development only); `email:dev` and `email:images` scripts |
| [vitest.config.ts](../vitest.config.ts) | Also runs `.test.tsx` files |
| [e2e/j06-checkout-cod.spec.ts](../e2e/j06-checkout-cod.spec.ts) | No longer looks for the email file |
| `.gitignore` | `.emails/` removed |

## Decisions and known limits

- **Only your own Gmail receives emails** until a domain is verified in Resend. There is no retry for failed emails yet.
- **Vercel**: this folder is linked to the Vercel project `ecommerce` (`.vercel/`, not committed). It is not connected to GitHub and nothing is deployed. The Resend account was made at resend.com directly, because Resend's Vercel setup needs a real domain.
- **Photos and links need a public web address.** They use `SITE_URL` from `.env`, which is `localhost` on your PC, so in a real inbox they only work once the site is online.
- **Fonts**: the site's fonts (Alexandria, IBM Plex Sans Arabic) load in Apple Mail and on iPhone. Gmail and Outlook use a similar system font instead.
- **Left and right in emails**: mail apps don't understand the logical CSS the site uses, so emails pick left or right alignment from the language. This is the only place in the code that does.
- **Security audit**: `npm audit` lists `domutils`, used by `react-email` to make the plain-text copy. The problem is slowness on deeply nested HTML. Our emails are our own fixed templates, and anything a shopper types is escaped, so it can't be triggered. The patched version needs a newer `htmlparser2` that `react-email` doesn't support yet.

## Changing the design

1. Run `npm.cmd run dev` (for the photos) and `npm.cmd run email:dev`, then open http://localhost:3002.
2. Edit the file for what you want to change:
   - colours, fonts, the Daily Wear header, the footer: [src/emails/_parts/Shell.tsx](../src/emails/_parts/Shell.tsx) (`colors` and `fonts` at the top);
   - the confirmation's layout: [src/emails/order-confirmation.tsx](../src/emails/order-confirmation.tsx);
   - the store alert: [src/emails/store-order-alert.tsx](../src/emails/store-order-alert.tsx);
   - the words, in both languages: the `email` section of `messages/en.json` and `messages/ar.json`.
3. Save and check the preview (restart `email:dev` if it doesn't change). Check the Arabic one too.
4. Run `npm.cmd test`: the email tests catch a broken template.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` (36 unit tests, 7 new) · `npm.cmd run test:e2e` (49 browser tests). All pass. A real production server also produced both emails without errors, in English and Arabic, and with a store email set.
