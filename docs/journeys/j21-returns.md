# J-21 · Handle a return

Branch `journey/j21-returns` · PRD: J-21, S-33, FR-031

## What's new

- **Returns** (`/en/admin/returns`) in the admin menu: a tab for each status (Requested, Approved, Received, Refunded, Rejected) with its count, and search by order number, name or mobile. Requests come oldest first. The dashboard's "Returns to review" tile now opens the Requested tab.
- **One return** (`/en/admin/returns/R-id`): the items with photos and SKUs, the reason, the customer's comment and photos, the customer, and the refund (amount, method, IBAN or wallet number).
- **Only the next step is offered:**
  - Requested → **Approve** (with an optional note to the customer) or **Reject** (a note is required).
  - Approved → **Mark received**, ticking which items go back on sale. Their stock goes up at once. A return whose items never arrived can still be rejected.
  - Received → refund. **Card:** "Refund … to the card" through Paymob, or "I already refunded it in Paymob". **Cash orders:** send the money by bank or wallet, then **Mark refunded** with the transfer's reference.
- **The refund** is the returned items' prices. The delivery fee isn't refunded.
- **Paymob refuses:** the error shows, the return stays Received, and the button tries again. **No clear answer:** the return points to the order page, where the admin settles it as in J-20. Settling it as refunded closes the return too. Nothing can be sent twice meanwhile.
- **Emails** to the customer, in the order's language: return approved, not accepted (with the store's note), and refunded (to the card, bank account or wallet).
- **The order page** in the panel lists its returns, and each return step is written in the order's history with who did it.

## Try it

Sign in at `/en/admin`, open Returns. To get a return, place an order, mark it delivered in Orders, then use "Return items" on the customer's order page.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/(panel)/returns/` | The list and one return |
| [src/components/admin/returns/](../../src/components/admin/returns/) | Table, status label, and the next-step buttons |
| [src/server/admin/returns.ts](../../src/server/admin/returns.ts) | Reading returns |
| [src/server/admin/return-actions.ts](../../src/server/admin/return-actions.ts), [return-steps.ts](../../src/server/admin/return-steps.ts) | Approve, reject, receive, refund |
| [e2e/j21-returns.spec.ts](../../e2e/j21-returns.spec.ts) | Tests |

## Changed

- `src/server/refunds.ts`: a card refund can belong to a return (its reference starts `return-<id>-`).
- `src/emails/order-update.tsx`: return approved and rejected emails, and refunds to a bank account or wallet.
- No database change: J-14 already made the tables.

## Checks

typecheck, lint, 88 unit tests, J-21 e2e 15/15 (run 3 times). Full e2e: 125 passed. The 4 that failed depend on local data: no orders in the last 30 days (J-01 best sellers), and the long knit dress XS no longer sold out (J-02, J-04, J-05).
