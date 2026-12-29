# J-14 · Request a return

Branch `journey/j14-request-return` · PRD: J-14, S-20, S-21, S-25, FR-024, FR-025, NFR-006

## What's new

- **Return items** on the page of a delivered order, for 14 days after delivery. Works for guests too, through Track order.
- **The return form** (`/en/order/return?key=...`): items and quantities, a reason, a comment, up to 3 photos, and for cash orders a bank account (IBAN) or mobile wallet. Card orders go back to the card.
- After sending, the order page shows the return with its status, and an email confirms it.
- **When it isn't possible** the page says why: "The return window ended on ...", or final sale.

## Try it

It needs a delivered order. Until the admin panel can mark one (J-20), use one of yours in the database.

## New files

| File | What it is |
|---|---|
| [src/app/[locale]/(store)/order/return/page.tsx](../../src/app/[locale]/(store)/order/return/page.tsx), [ReturnForm.tsx](../../src/components/store/order/ReturnForm.tsx) | The form |
| [src/components/store/order/OrderReturns.tsx](../../src/components/store/order/OrderReturns.tsx) | Returns on the order page |
| [src/lib/returns.ts](../../src/lib/returns.ts), [src/server/return-actions.ts](../../src/server/return-actions.ts), [returns.ts](../../src/server/returns.ts) | The rules, and saving a request |
| [src/lib/shrink-photo.ts](../../src/lib/shrink-photo.ts), [src/server/photos.ts](../../src/server/photos.ts) | Photos made smaller in the browser, then checked and saved as WebP |
| [src/server/secret-box.ts](../../src/server/secret-box.ts) | Encrypts IBANs and wallet numbers |
| [src/components/ui/TextArea.tsx](../../src/components/ui/TextArea.tsx) | A labelled text box |
| [e2e/j14-request-return.spec.ts](../../e2e/j14-request-return.spec.ts) | Tests |

## Database

`20261230020000_returns`: return requests, their items, uploaded photos, and whether each ordered item was final sale at the time.

## Decisions and known limits

- **A new setting, `DATA_KEY`,** encrypts IBANs and wallet numbers. It must be set on Vercel before this goes live; without it, cash orders can't send a return request.
- **Photos are kept in the database,** so no other service is needed. Each is about 0.2 MB after shrinking. If the store ever has thousands of photos, they can move to file storage.
- **Photos have no place or camera details:** those are removed. iPhone HEIC files only work in browsers that can read them (iPhones convert them by themselves).
- **IBANs and wallet numbers are deleted 90 days** after the refund or refusal. The cleaning runs whenever someone asks for a return or the store opens Returns, not on a timer.
- **Refunds cover the items, not the delivery fee.** An item can be in one return only: if the store turns it down, the shopper calls the store.

## Checks

`npm.cmd run lint` · `npm.cmd run typecheck` · `npm.cmd test` · `npm.cmd run test:e2e`. All pass: 77 unit tests and 101 browser tests.
