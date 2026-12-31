# Daily Wear · Every feature at a glance

Live: https://dailywear.vercel.app · English (default) and Arabic (right-to-left) · details per journey in `docs/journeys/`, database tables in `docs/database.md`.

## Shoppers

| Area | What it does |
|---|---|
| **Home** | Banner, departments (Women, Men, Kids), New in row, delivery/payment/returns strip, Best sellers row |
| **Header** | Women, Men, Kids and New in links; the one for the open page is highlighted · search, account, cart · admins also see an Admin panel button |
| **Language** | Switch English ↔ Arabic on any page; the choice is remembered |
| **New in / Best sellers** | `/new`: newest 24 products · `/best-sellers`: top sellers of the last 30 days |
| **Browse** | Department and category pages with filters (size, colour, price, category), sort and shareable filtered links · 12 products per page · photos load as you scroll |
| **Search** | Searches names, descriptions, categories and colours in both languages; understands Arabic spelling variants |
| **Product page** | Photos per colour, stock per size, size guide, add to cart, "no longer available" for removed items |
| **Cart** | Saved for 30 days (guests too), quantities capped at stock, prices and stock rechecked on every visit |
| **Checkout** | Delivery details → payment and review → place order · fee by governorate shown before paying |
| **Payment** | Cash on delivery, or card through Paymob (15-minute limit to pay) |
| **Confirmation** | Thank-you page plus a confirmation email in the shopper's language |
| **Account** | Sign up, sign in (locks after 5 wrong tries), forgot or reset password, profile, change password, saved addresses |
| **Orders** | My orders list; track by order number + mobile (guests too); order page with status steps and the tracking number |
| **Cancel** | Before shipping, with a reason; card orders are refunded automatically |
| **Returns** | Within 14 days of delivery: items, reason, photos, refund details (not for final-sale items) |
| **Emails** | Order confirmation and each order step, cancellation, return requested, approved, rejected and refunded, welcome, password reset |

## Admin panel (`/admin`, admins only)

| Area | What it does |
|---|---|
| **Sign in** | Admin accounts only; signed out after 8 hours idle; "Admin panel" button in the store header for admins |
| **Dashboard** | Orders to confirm and to ship, returns to review, low stock, sales today and this month, latest orders · each count opens its list |
| **Products** | Add or edit in English and Arabic, price and sale price, photos, colours and sizes, size guide, final sale, draft or publish ([every input](journeys/j18-products.md#every-input-of-the-form)) |
| **Inventory** | Stock per colour and size: in stock, reserved, available · low-stock filter |
| **Orders** | Tabs by status, search, full history · confirm → ship (tracking number) → deliver → cash collected · cancel and refund · packing slip |
| **Returns** | Tabs by status, search · approve or reject with a note → mark received, choosing what goes back in stock → refund to the card through Paymob, or record a bank or wallet transfer · emails the customer at each step |
| **Customers** | Accounts and guests (guest orders grouped by email), search by name, email or mobile · each with contact, addresses, orders and amount spent · every order links to its customer |
| **Settings** | Delivery fee per governorate and delivery on or off · cash on delivery on or off and its order limit, card on or off · store phone, email, address, social links and return window (shown in the footer, announcement bar and product pages) |
| **Store emails** | A new-order alert, linking to the order in the panel |

## Not built (no screen yet)

Deleting an account (J-16, dropped) · editing departments and categories. These are done in the database or code for now; admins are added with `npm run admin:add`.
