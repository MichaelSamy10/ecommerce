# J-23 · Look up a customer

Branch `journey/j23-customers` · PRD: J-23, S-34, FR-033

## What's new

- **Customers** (`/en/admin/customers`) in the admin menu. One list of everyone who shops:
  - **Accounts:** shoppers who signed up.
  - **Guests:** people who ordered without an account. All guest orders with the same email are one guest.
  - Tabs All, Accounts and Guests with counts, and search by name, email or mobile. The search also looks at the names and mobiles typed on orders, so a customer is found by the number they called from.
  - Columns: name, email, mobile, orders, spent, last order, account or guest. The latest buyers come first.
- **One customer:** contact (click to call or email), when they joined (accounts) or first ordered (guests), language, marketing emails (accounts), a summary (orders and spent), addresses, and every order linking to its page.
  - Accounts show their saved addresses, the default first. Guests show the addresses their orders went to (the last 5 different ones).
- **A guest who later signs up** with the same email: their guest orders appear under the account, and they're no longer listed as a guest.
- **The order page** in the panel has "All orders of this customer" under the customer's details.
- **What counts:** card orders still waiting for payment aren't counted. Cancelled orders count as orders but not as money spent. Refunds of returns are not taken off.
- No match: "No customers found".

## Try it

Sign in at `/en/admin`, open Customers, and search for the mobile number of one of your orders.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/(panel)/customers/` | The list and one customer |
| [src/components/admin/customers/CustomersTable.tsx](../../src/components/admin/customers/CustomersTable.tsx) | The customers table |
| [src/server/admin/customers.ts](../../src/server/admin/customers.ts) | The list (one SQL query for accounts and guests) and one customer |
| [e2e/j23-customers.spec.ts](../../e2e/j23-customers.spec.ts) | Tests |

## Changed

- The admin order page links to its customer. A customer's address is `/admin/customers/<account id>`, or `/admin/customers/o<order number>`, which opens the customer of that order.
- No database change.

## Checks

typecheck, lint, 96 unit tests, build. J-23 e2e 3/3 (run 3 times). Full e2e: 124 passed. The 12 that failed depend on local data: no recent orders (J-01 best sellers), the long knit dress XS no longer sold out (J-04, J-05), and a new published product "Dress" in Women → Dresses, which changes the counts the J-02 category tests expect.
