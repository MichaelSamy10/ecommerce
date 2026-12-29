# Clothing e-commerce website PRD

Dec 17, 2026 · @Michael

> Changes since this PRD was written are recorded in the root `CLAUDE.md` (decisions) and `docs/journeys/` (what each journey built). The main one: English is the default language, not Arabic (A8).

## Overview

A bilingual (English and Arabic) website where one clothing store sells its own products to shoppers across Egypt, paid by cash on delivery or card. Version 1 is deliberately simple: one store, web only, a small admin panel, no marketplace features.

| Item | Value |
| --- | --- |
| Working name | Store website (name to be decided) |
| Pitch | Browse, pick a size, pay on delivery or by card, in Arabic or English |
| Problem | The store sells only in person and on social media, so orders are taken by hand in DMs, stock is tracked manually and customers can’t see sizes or prices in one place |
| Solution | A responsive web store with a catalog, cart, checkout, order tracking, and an admin panel to manage products, stock and orders |
| Platform | Responsive website for desktop and mobile browsers |
| Market | Egypt, prices in EGP |
| Languages | Arabic (right-to-left) and English, switchable on every page |

## Goals and non-goals

Version 1 succeeds if shoppers can buy without contacting the store, and staff can run every order from the admin panel.

| Goal | Success metric (first 3 months after launch) |
| --- | --- |
| G1: Shoppers complete purchases on their own | Checkout conversion of 2% or more of sessions |
| G2: Checkout is fast and easy | 70% or more of started checkouts are completed |
| G3: Arabic and English work equally well | Under 1% of support contacts are about language or layout issues |
| G4: Staff manage orders without spreadsheets | 100% of orders are created and updated in the admin panel |
| G5: Fewer failed deliveries | Cash-on-delivery refusal rate under 10% |

**Non-goals for version 1:** mobile apps, multiple sellers or a marketplace, wishlists, product reviews, promo codes, loyalty points, wallet payments, SMS or WhatsApp notifications, live chat, multiple currencies, delivery outside Egypt, multiple staff roles.

## Assumptions and constraints

These were assumed to keep version 1 simple. Each one can be changed.

| ID | Assumption or constraint |
| --- | --- |
| A1 | One store sells its own clothing: categories Women, Men and Kids, each with subcategories |
| A2 | Products come in variants by size and colour. Each variant has its own SKU and stock count |
| A3 | Payment methods: cash on delivery (COD) and card (Visa, Mastercard, Meeza) through one Egyptian payment gateway, using the gateway’s hosted payment page so card data never touches our servers |
| A4 | Delivery only inside Egypt, through one courier. The shipping fee is a flat amount per governorate, set by the admin |
| A5 | Guests can check out without an account. Accounts are optional and use email and password |
| A6 | Notifications are by email only in version 1 |
| A7 | Returns are accepted within 14 days of delivery for unworn items. Refunds go to the original card, or by bank transfer or wallet for COD orders, handled manually by staff |
| A8 | **Changed: English is the default language** (decided during J-01). ~~Arabic is the default language.~~ Prices use Western digits (1,250 EGP) in both languages |
| A9 | Prices include VAT. No tax is added at checkout |
| A10 | One admin role with full access. The store owner and staff share it in version 1 |
| C1 | Egyptian consumer protection and data protection laws apply: returns policy, clear prices, privacy policy and consent for marketing emails. To be confirmed by legal review |
| C2 | Payment card data is handled only by the gateway (PCI DSS scope stays with the gateway) |

## Personas and roles

Three personas cover version 1: two shoppers and the person who runs the store.

| Persona | Who they are | Goals | Frustrations |
| --- | --- | --- | --- |
| P1 Mariam, mobile shopper | 26, Cairo, shops on her phone in Arabic, pays cash on delivery | Find her size fast, see the real price including delivery, order in under 3 minutes | Asking for prices in DMs, items out of stock after she orders, not knowing where her order is |
| P2 Omar, returning customer | 34, Alexandria, uses a laptop in English, pays by card | Reorder quickly with a saved address, track orders, return items that don’t fit | Re-typing his address, unclear return rules |
| P3 Nour, store admin | Store owner or staff member, works on a laptop | Add products in both languages, keep stock right, move orders through shipping | Stock kept in spreadsheets, orders scattered across chats |

| Role | Can do |
| --- | --- |
| Guest | Browse, search, use the cart, check out, track an order with order number and phone |
| Customer (signed in) | Everything a guest can, plus save addresses, see order history, cancel and request returns from the account, edit profile, delete account |
| Admin | Everything in the admin panel: products, stock, orders, returns, customers, settings. Cannot see card numbers |

## Scope: MVP and later

The MVP is the smallest store that takes, pays for and delivers an order end to end in both languages.

**MVP (version 1)**

- Arabic and English with a language switch, right-to-left layout for Arabic
- Home page, category pages, search, filters (size, colour, price) and sorting
- Product page with size and colour choice, stock status and a size guide
- Cart for guests and customers
- Checkout as guest or customer, shipping fee by governorate, COD or card payment
- Order confirmation, order tracking, cancelling before shipping, return requests
- Customer accounts: sign up, sign in, password reset, profile, addresses, order history, account deletion
- Emails: welcome, order confirmation, status updates, password reset, return updates
- Admin panel: dashboard, products with variants and images, stock, orders, returns and refunds, customers, settings

**Later**

- Mobile apps (iOS and Android)
- Wishlist, product reviews, recently viewed items
- Promo codes and sales prices with start and end dates
- Wallet and instant payments (mobile wallets, InstaPay), instalments
- SMS and WhatsApp order updates
- Courier API integration for automatic tracking numbers
- Several staff roles with different permissions
- Size recommendations and fit feedback

## User journeys

22 journeys cover every role: 15 for shoppers (J-01 to J-16; J-15 is no longer used) and 7 for the admin (J-17 to J-23). Steps read as user action → system response, with the screen in brackets.

### Shopper journeys

**J-01 First visit and language choice** (P1, Guest). Trigger: opens the site from a social media link. Preconditions: none.

1. Opens the site → Home page loads in the saved language, or Arabic if none is saved \[S-02, S-01\]
2. Taps “English” in the header → the same page reloads in English, left-to-right, and the choice is saved \[S-01\]

- Alternate: lands straight on a product link → Product page in the default language \[S-05\]
- Error: the page fails to load → error page with a Retry button \[S-24\]
- End state: the shopper sees the store in their language.

**J-02 Browse a category and filter** (P1, any role). Trigger: wants to look at dresses. Preconditions: none.

1. Opens the menu and picks Women > Dresses → Category page with a product grid, 24 per page \[S-01, S-03\]
2. Applies Size M and a price range → the grid updates, the filter chips show, the product count updates \[S-03\]
3. Sorts by “Price: low to high” → the grid reorders \[S-03\]
4. Taps a product → Product page \[S-05\]

- Empty: no products match → “No items match these filters” with a Clear filters button \[S-03\]
- Error: network fails while filtering → inline error, previous results stay, Retry \[S-03\]
- End state: the shopper finds a product to look at.

**J-03 Search** (P2, any role). Trigger: looks for “linen shirt”. Preconditions: none.

1. Types in the header search and presses Enter → Search results for the term, in either language \[S-01, S-04\]
2. Filters and sorts as in J-02 → results update \[S-04\]

- Empty: no results → “No results for ‘linen shirt’”, spelling tips and links to top categories \[S-04\]
- Invalid: an empty search does nothing; a 1-character search asks for at least 2 characters \[S-01\]
- End state: the shopper opens a matching product \[S-05\].

**J-04 View a product and add to cart** (P1, any role). Trigger: opens a product. Preconditions: the product is published.

1. Views photos, price, description, colours and sizes → Product page \[S-05\]
2. Opens “Size guide” → size chart for this product type \[S-06\]
3. Picks a colour and a size → stock status updates (“In stock” or “Only 2 left”) \[S-05\]
4. Taps “Add to cart” → confirmation toast with “View cart”, cart count in the header goes up \[S-05, S-01\]

- Invalid: taps Add without a size → “Choose a size” next to the size picker, nothing is added \[S-05\]
- Out of stock: that size is shown crossed out and can’t be picked; if all sizes are out, the button reads “Out of stock” \[S-05\]
- Stock limit: tries to add more than the stock → “Only 3 available” and the quantity is capped \[S-05\]
- End state: the item is in the cart.

**J-05 Manage the cart** (P1, any role). Trigger: taps the cart icon. Preconditions: none.

1. Opens the cart → items with photo, size, colour, quantity, price, subtotal \[S-07\]
2. Changes a quantity or removes an item → totals update at once \[S-07\]
3. Taps “Checkout” → Delivery details \[S-08\]

- Empty: no items → “Your cart is empty” with a Continue shopping button \[S-07\]
- Changed since added: an item’s price changed or stock ran out → the line is flagged (“Price changed to 850 EGP” or “No longer available”) and checkout is blocked until out-of-stock lines are removed \[S-07\]
- End state: the cart is ready for checkout. A guest cart is kept in the browser for 30 days.

**J-06 Check out with cash on delivery** (P1, Guest). Trigger: taps Checkout. Preconditions: cart has items in stock.

1. Chooses “Continue as guest” or signs in → Delivery details form \[S-08\]
2. Enters full name, mobile number, email, governorate, city or area, street address, building, floor, apartment, notes → the shipping fee for that governorate shows in the summary \[S-08\]
3. Taps Continue → Payment and review: items, address, subtotal, shipping, total \[S-09\]
4. Picks “Cash on delivery” and taps “Place order” → order is created, stock is reserved, confirmation page with order number \[S-11\]
5. → Order confirmation email sent \[S-25\]

- Invalid: wrong mobile format (must be an 11-digit Egyptian number starting 01) or missing fields → inline errors in the user’s language, Continue stays disabled \[S-08\]
- Stock ran out during checkout → “Some items are no longer available” and a return to the cart with those lines flagged \[S-07\]
- Double tap: Place order is disabled after the first tap, so only one order is made \[S-09\]
- Over COD limit: total is above the COD limit set in Settings → COD is hidden and card is the only option \[S-09\]
- Network error on Place order → “We couldn’t place your order”, nothing is charged, Retry \[S-09\]
- End state: order is in status Placed and the shopper has the order number.

**J-07 Check out with card** (P2, any role). Trigger: picks Card at payment. Preconditions: J-06 steps 1–3 done.

1. Picks “Card” and taps “Pay now” → redirected to the gateway’s secure payment page \[S-09, S-10\]
2. Enters card details and completes 3-D Secure → returned to the store, order created and marked Paid, confirmation page \[S-11\]
3. → Order confirmation email sent \[S-25\]

- Declined or cancelled: returned to Payment and review with “Payment didn’t go through. You were not charged” and options to retry or switch to COD; the cart is kept \[S-09\]
- Gateway timeout: the order is held as “Payment pending” for 15 minutes until the gateway confirms, the page shows “Confirming your payment” \[S-11\]
- End state: order is Placed and Paid.

**J-08 Sign up** (P2, Guest). Trigger: taps “Create account” in the header or after checkout. Preconditions: none.

1. Enters name, email, mobile and password → account created and signed in, welcome email sent \[S-14, S-25\]
2. → returned to the page they came from; a guest cart is kept \[S-01\]

- Invalid: email already used → “An account with this email exists” and a Sign in link; weak password (under 8 characters) → inline rule \[S-14\]
- Offer after guest checkout: the confirmation page offers “Save your details”, which pre-fills the form \[S-11\]
- End state: the shopper has an account.

**J-09 Sign in** (P2, Guest). Trigger: taps “Sign in”. Preconditions: has an account.

1. Enters email and password → signed in and returned to the previous page \[S-13\]
2. → a guest cart merges with the saved cart; quantities are added and capped at stock \[S-07\]

- Wrong details: “Email or password is incorrect” without saying which \[S-13\]
- Too many attempts: after 5 failed tries in 15 minutes, sign-in is paused for 15 minutes \[S-13\]
- End state: the customer is signed in.

**J-10 Reset a password** (P2, Customer). Trigger: taps “Forgot password?”. Preconditions: has an account.

1. Enters email → “If this email has an account, we’ve sent a link” \[S-15\]
2. Opens the link in the email → sets a new password twice → signed in, Profile page \[S-25, S-16, S-17\]

- Expired or used link (valid 1 hour, once): “This link has expired” with a button to send a new one \[S-16\]
- End state: the password is changed and other sessions are signed out.

**J-11 Manage profile and addresses** (P2, Customer). Trigger: opens My account. Preconditions: signed in.

1. Edits name or mobile and saves → “Saved” \[S-17\]
2. Opens Addresses, adds or edits an address, sets one as default → list updates \[S-18\]
3. Deletes an address after confirming → it is removed \[S-18\]
4. Next checkout → the default address is pre-selected \[S-08\]

- Empty: no addresses → “No saved addresses” and an Add address button \[S-18\]
- Invalid: same rules as checkout \[S-18\]
- End state: details are saved for faster checkout.

**J-12 Track an order** (P1 guest, P2 customer). Trigger: wants to know where the order is. Preconditions: an order exists.

1. Customer: opens My orders → list with status for each order \[S-19\]
2. Guest: opens “Track order” from the footer or email, enters order number and mobile → order found \[S-12\]
3. Opens the order → status timeline (Placed, Confirmed, Shipped, Delivered), items, address, total, courier tracking number when shipped \[S-20\]

- Not found: “We couldn’t find an order with these details” \[S-12\]
- Empty: customer with no orders → “No orders yet” and Start shopping \[S-19\]
- End state: the shopper knows the order status.

**J-13 Cancel an order** (P1, any role). Trigger: changes their mind. Preconditions: order status is Placed or Confirmed.

1. Opens the order and taps “Cancel order” → picks a reason and confirms \[S-20\]
2. → status becomes Cancelled, stock is returned, cancellation email sent; a card payment is refunded automatically \[S-20, S-25\]

- Not allowed: after Shipped, the button is hidden and the page says to refuse delivery or request a return \[S-20\]
- End state: the order is cancelled.

**J-14 Request a return** (P2, any role). Trigger: an item doesn’t fit. Preconditions: order Delivered within the last 14 days.

1. Opens the order and taps “Return items” → Return request form \[S-20, S-21\]
2. Picks items and quantities, a reason (wrong size, damaged, not as described, changed mind), optional photos, and a refund method for COD orders (bank account or mobile wallet) → submits \[S-21\]
3. → return is Requested, return confirmation email sent, order shows the return status \[S-20, S-25\]

- Not allowed: past 14 days, or the item is marked final sale → the button is hidden with the reason \[S-20\]
- Invalid: no item picked or photo over 5 MB → inline error \[S-21\]
- End state: return is Requested and waits for the admin (J-21).

**J-16 Delete an account** (P2, Customer). Trigger: no longer wants an account. Preconditions: signed in.

1. Opens Profile and taps “Delete account” → a modal explains what is deleted and asks for the password \[S-17, S-22\]
2. Confirms → personal data is removed or anonymised, order records are kept for the legal retention period without personal details, signed out \[S-02\]

- Blocked: an order is still open (not Delivered or Cancelled) → “You can delete your account after your open orders are complete” \[S-22\]
- End state: the account no longer exists.

### Admin journeys

**J-17 Admin sign-in** (P3, Admin). Trigger: starts the working day. Preconditions: has an admin account.

1. Opens /admin and enters email and password → Dashboard \[S-26, S-27\]

- Wrong details or too many attempts: same rules as J-09 \[S-26\]
- Forgot password: same flow as J-10, using the admin email \[S-15, S-16\]
- Session: signs out automatically after 8 hours of inactivity
- End state: the admin is in the panel.

**J-18 Add or edit a product** (P3, Admin). Trigger: new stock arrives. Preconditions: signed in as admin.

1. Opens Products and taps “Add product” → Product editor \[S-28, S-29\]
2. Enters name and description in Arabic and English, category, price, optional compare-at price, product type for the size guide, final-sale flag \[S-29\]
3. Uploads photos and orders them → previews show \[S-29\]
4. Adds colours and sizes → a variant row is made for each colour and size, each with SKU and stock \[S-29\]
5. Saves as Draft or Publishes → the product appears in the list and, if published, on the store \[S-28, S-03\]

- Invalid: missing name in either language, price 0 or empty, duplicate SKU, image over 5 MB or not JPG, PNG or WebP → inline errors, cannot publish \[S-29\]
- Unsaved changes: leaving the page asks “Discard changes?” \[S-29\]
- Upload fails → the photo shows a Retry icon, other photos stay \[S-29\]
- Edit: changing price does not change orders already placed
- Hide: “Unpublish” removes it from the store but keeps it in past orders
- End state: the product is live or saved as a draft.

**J-19 Update stock** (P3, Admin). Trigger: counts stock or receives a delivery. Preconditions: products exist.

1. Opens Inventory → all variants with SKU, stock, reserved and low-stock flag \[S-30\]
2. Filters “Low stock” (5 or fewer) → list narrows \[S-30\]
3. Edits a stock number inline and saves → the store shows the new availability at once \[S-30, S-05\]

- Invalid: a negative or non-whole number → inline error \[S-30\]
- Empty: no low-stock items → “All items are well stocked” \[S-30\]
- End state: stock matches the shelf.

**J-20 Process an order** (P3, Admin). Trigger: a new order email or the dashboard count. Preconditions: an order is Placed.

1. Opens Orders, filters “Placed” → new orders, oldest first \[S-31\]
2. Opens an order → items, customer, address, payment method and status, history \[S-32\]
3. For COD, calls the customer to confirm, then taps “Confirm” → status Confirmed, email sent \[S-32, S-25\]
4. Hands to the courier, enters the tracking number and taps “Mark shipped” → status Shipped, email with tracking number \[S-32, S-25\]
5. When delivered, taps “Mark delivered” (and “COD collected” for cash) → status Delivered, the 14-day return window starts, email sent \[S-32, S-25\]
6. Prints a packing slip if needed → printable page in Arabic \[S-32\]

- Cancel by store: customer unreachable or refuses delivery → “Cancel order” with a reason; stock returns; card payments are refunded \[S-32\]
- Wrong order of steps: the buttons only allow the next valid status \[S-32\]
- Empty: no orders in a status → “No orders here” \[S-31\]
- End state: the order is Delivered or Cancelled.

**J-21 Handle a return** (P3, Admin). Trigger: a return is Requested. Preconditions: J-14 done.

1. Opens Returns → requests with status, date, order and reason \[S-33\]
2. Opens one and approves or rejects it with a note → status Approved or Rejected, email sent to the customer \[S-33, S-25\]
3. When the items arrive, marks “Received” and chooses whether to restock each item → stock goes up for restocked items \[S-33\]
4. Refunds: for card, taps “Refund” (sent through the gateway); for COD, sends money by bank or wallet outside the system and taps “Mark refunded” with a reference → status Refunded, email sent \[S-33, S-25\]

- Gateway refund fails → error shown, status stays Received, Retry \[S-33\]
- End state: the return is Refunded or Rejected.

**J-22 Change store settings** (P3, Admin). Trigger: courier prices change. Preconditions: signed in.

1. Opens Settings → tabs: Shipping, Payments, Store info \[S-35\]
2. Edits the fee for a governorate or turns delivery to it off → saves → checkout uses the new fee for new orders \[S-35, S-08\]
3. Sets the COD limit, turns COD or card on or off, edits store phone, email and social links → saves \[S-35\]

- Invalid: a negative fee, or both payment methods turned off → “At least one payment method must be on” \[S-35\]
- End state: the store uses the new settings.

**J-23 Look up a customer** (P3, Admin). Trigger: a customer calls about an order. Preconditions: signed in.

1. Opens Customers and searches by name, email or mobile → matching customers, guests included \[S-34\]
2. Opens one → contact details, addresses, orders with links \[S-34, S-32\]

- Empty: no match → “No customers found” \[S-34\]
- End state: the admin has the customer’s order history.

## Screen inventory

The site has 34 surfaces: 12 store screens, 11 account screens (including the error page), 1 set of emails and 10 admin screens. Every screen exists in Arabic (right-to-left, mirrored layout) and English.

Shared state rules: loading shows grey skeleton blocks shaped like the content; errors show a short message in the user’s language with a Retry button; success shows a toast for 3 seconds. The cells below list each screen’s own states.

### Store

| ID | Screen | Purpose and roles | Reached from → goes to | Key components (top to bottom) | Actions | Empty / loading / error / success |
| --- | --- | --- | --- | --- | --- | --- |
| S-01 | Header and footer (on every page) | Navigation for everyone | Every page → S-02, S-03, S-04, S-07, S-12, S-13, S-17 | Header: logo, category menu, search box, language switch (عربي / English), account icon, cart icon with count. Footer: Track order, store phone, social links, payment logos | Open menu, search, switch language, open cart or account | Cart count hidden at 0. Search under 2 characters shows a hint |
| S-02 | Home | First impression, paths into the catalog. All roles | S-01 logo, direct link → S-03, S-05 | Hero banner with button, category tiles (Women, Men, Kids), New arrivals row, Best sellers row, delivery and returns info strip | Tap banner, category or product | Empty rows are hidden. Loading: skeleton tiles. Error: page error S-24 |
| S-03 | Category page | Browse one category. All roles | S-01 menu, S-02 → S-05 | Breadcrumb, title, product count, filters (size, colour, price range, subcategory), sort (newest, price up, price down), product grid (photo, name, price, sale price, “Sold out” badge), pagination | Filter, sort, clear filters, change page, open product | Empty: “No items match these filters” + Clear filters. Error: inline Retry, old results stay |
| S-04 | Search results | Results for a search term. All roles | S-01 search → S-05 | Search term, result count, same filters, sort and grid as S-03 | Same as S-03 | Empty: “No results for ‘…’”, tips, top category links |
| S-05 | Product page | Decide and add to cart. All roles | S-03, S-04, S-02, shared link → S-06, S-07 | Photo gallery with zoom, name, price (and crossed-out compare price), colour swatches, size buttons, stock message, quantity, Add to cart, Size guide link, description, material and care, delivery and returns note, “Final sale” note if set | Pick colour, size, quantity; add to cart; open size guide | Out of stock size crossed out; all out → “Out of stock” button. No size chosen → “Choose a size”. Unpublished or deleted → S-24 with “This product is no longer available”. Success toast “Added to cart” + View cart |
| S-06 | Size guide (modal) | Pick the right size. All roles | S-05 → S-05 | Size table in cm for the product type, how-to-measure tips | Close | No guide set for the product type → link hidden on S-05 |
| S-07 | Cart | Review items before checkout. All roles | S-01, S-05 toast, S-08 (stock change) → S-05, S-08 | Line items (photo, name, colour, size, quantity stepper, line price, Remove), subtotal, “Delivery calculated at checkout”, Checkout button, Continue shopping | Change quantity, remove, check out | Empty: “Your cart is empty” + Continue shopping. Changed price or stock flagged per line; checkout blocked until sold-out lines are removed |
| S-08 | Checkout: delivery details | Who and where to deliver. All roles | S-07 → S-09, S-13 | Guest or Sign in choice, name, mobile, email, governorate dropdown, city or area, street, building, floor, apartment, landmark or notes; for customers, saved address picker; order summary with shipping fee | Fill form, pick saved address, continue | Inline field errors. Governorate with delivery turned off shows “We don’t deliver here yet”. Loading fee: spinner in summary |
| S-09 | Checkout: payment and review | Choose payment and place the order. All roles | S-08 → S-10, S-11, S-07 | Delivery address with Edit, items, subtotal, shipping, total, payment choice (Cash on delivery, Card), terms note, Place order or Pay now | Choose payment, place order, edit address | Place order disabled while sending. COD hidden above the COD limit. Payment failure banner “Payment didn’t go through. You were not charged” |
| S-10 | Card payment (gateway page) | Secure card entry, run by the gateway | S-09 → S-11 or back to S-09 | Gateway’s hosted page with store logo, amount, card fields, 3-D Secure | Pay, cancel | All states handled by the gateway; cancel or decline returns to S-09 |
| S-11 | Order confirmation | Confirm the order. All roles | S-09, S-10 → S-02, S-14, S-20 | Thank-you message, order number, summary, payment method, expected delivery (2–5 working days), “Save your details” for guests, Track order button | Create account, view order, continue shopping | Payment pending: “Confirming your payment” that refreshes every 5 seconds for up to 15 minutes |
| S-12 | Track order (guest) | Find an order without an account | S-01 footer, S-25 email → S-20 | Order number field, mobile field, Find order | Look up order | Not found: “We couldn’t find an order with these details”. 5 failed tries in 15 minutes → paused for 15 minutes |

### Account

| ID | Screen | Purpose and roles | Reached from → goes to | Key components | Actions | Empty / loading / error / success |
| --- | --- | --- | --- | --- | --- | --- |
| S-13 | Sign in | Customers sign in | S-01, S-08 → previous page, S-14, S-15 | Email, password with show/hide, Sign in, Forgot password, Create account | Sign in | Wrong details: “Email or password is incorrect”. Paused after 5 failures |
| S-14 | Sign up | Create an account. Guests | S-01, S-13, S-11 → previous page | Name, email, mobile, password with rules, marketing emails checkbox (unticked) | Create account | Email already used + Sign in link. Password rule shown inline. Success: welcome toast |
| S-15 | Forgot password | Ask for a reset link. Customers and admin | S-13, S-26 → S-16 by email | Email field, Send link | Send | Always shows “If this email has an account, we’ve sent a link” |
| S-16 | Reset password | Set a new password | S-25 email link → S-17 or S-27 | New password, confirm password, Save | Save | Mismatch inline. Expired or used link → “This link has expired” + Send a new link |
| S-17 | Account: profile | Edit personal details. Customers | S-01 account icon → S-18, S-19, S-22 | Side menu (Profile, Addresses, Orders, Sign out), name, email (read-only), mobile, change password, marketing emails toggle, Delete account | Save, change password, sign out, delete account | Success toast “Saved”. Field errors inline |
| S-18 | Account: addresses | Manage saved addresses. Customers | S-17 → address form modal | Address cards with Default badge, Edit, Delete, Set as default; Add address opens a form modal with the same fields as S-08 | Add, edit, delete, set default | Empty: “No saved addresses” + Add address. Delete asks to confirm |
| S-19 | Account: orders | Order history. Customers | S-17 → S-20 | Order cards: number, date, status chip, total, item photos | Open order | Empty: “No orders yet” + Start shopping |
| S-20 | Order detail | Status, cancel, return. Customers and guests via S-12 | S-19, S-12, S-11, email → S-21 | Status timeline (Placed, Confirmed, Shipped, Delivered or Cancelled), courier and tracking number, items, address, payment method and status, totals, Cancel order, Return items, return status if any | Cancel, start a return, contact store | Cancel shown only for Placed or Confirmed. Return shown only within 14 days of delivery; otherwise the reason is shown. Cancel asks for a reason and confirmation |
| S-21 | Return request | Ask to return items | S-20 → S-20 | Item checkboxes with quantity, reason dropdown, comment, photo upload (up to 3, 5 MB each), refund method for COD (bank IBAN or mobile wallet number), Submit | Submit | Nothing selected or file too big → inline error. Success: “Return requested” and back to S-20 |
| S-22 | Delete account (modal) | Confirm account deletion. Customers | S-17 → S-02 | What will be deleted, password field, Delete my account, Cancel | Delete | Open orders → blocked with message. Wrong password inline |
| S-24 | Not found and error page | Recover from a broken link or failure | Any → S-02 | Message, search box, Go to home, Retry for server errors | Search, go home, retry | 404: “We couldn’t find this page”. 500: “Something went wrong on our side” |

### Emails

| ID | Surface | Sent when | Content |
| --- | --- | --- | --- |
| S-25 | Transactional emails, in the language used at the time of the action | Welcome (J-08), order confirmation (J-06, J-07), confirmed, shipped, delivered, cancelled (J-13, J-20), password reset (J-10), return requested, approved, rejected, refunded (J-14, J-21), new order alert to the store (J-06, J-07) | Store logo, short heading, order number and summary where relevant, a button to the order (S-20) or S-12 for guests, store contact details. Plain-text version included |

### Admin (desktop first, Arabic and English)

| ID | Screen | Purpose | Reached from → goes to | Key components | Actions | Empty / loading / error / success |
| --- | --- | --- | --- | --- | --- | --- |
| S-26 | Admin sign in | Secure entry | /admin → S-27, S-15 | Email, password, Sign in, Forgot password | Sign in | Same as S-13 |
| S-27 | Dashboard | Today at a glance | S-26, side menu → S-31, S-30, S-33 | Side menu (Dashboard, Orders, Products, Inventory, Returns, Customers, Settings), counts: orders to confirm, to ship, returns to review, low-stock items; today’s and this month’s sales in EGP; latest 10 orders | Open any count or order | No orders yet: counts show 0 with “No orders yet” |
| S-28 | Products list | Find and manage products | Side menu → S-29 | Search, filters (category, status Draft or Published, stock), table: photo, name, category, price, total stock, status, Add product | Add, edit, publish or unpublish, search | Empty: “No products yet” + Add product |
| S-29 | Product editor | Create or edit a product | S-28 → S-28 | Arabic and English tabs for name and description, category, product type, price, compare-at price, final-sale toggle, photos (drag to order, first is main), colours, sizes, variant table (colour, size, SKU, stock), Save draft, Publish | Save, publish, unpublish, delete draft | Field errors block publishing. Upload failure per photo with Retry. Leaving with changes asks to discard |
| S-30 | Inventory | Keep stock correct | Side menu, S-27 → S-29 | Search by name or SKU, Low stock filter, table: product, colour, size, SKU, in stock, reserved, available, editable stock field | Edit stock, save | Empty low-stock filter: “All items are well stocked”. Invalid numbers inline |
| S-31 | Orders list | Work the order queue | Side menu, S-27 → S-32 | Status tabs (Placed, Confirmed, Shipped, Delivered, Cancelled, Payment pending), search by order number, name or mobile, date filter, table: number, date, customer, governorate, payment, total, status | Filter, search, open | Empty tab: “No orders here” |
| S-32 | Order detail (admin) | Move one order forward | S-31, S-34 → S-31 | Status and next-step button (Confirm, Mark shipped with tracking number, Mark delivered, COD collected), Cancel with reason, customer and address with click-to-call, items, payment details, internal notes, status history with who and when, Print packing slip | Change status, cancel, add note, print | Only the next valid status is offered. Refund failure banner with Retry |
| S-33 | Returns | Review and refund returns | Side menu, S-27, S-32 → S-32 | Status tabs (Requested, Approved, Received, Refunded, Rejected), table; detail panel with items, reason, photos, refund method, Approve, Reject with note, Mark received with restock choice, Refund or Mark refunded with reference | Approve, reject, receive, refund | Empty tab: “No returns here”. Gateway refund error with Retry |
| S-34 | Customers | Look up customers | Side menu → S-32 | Search, table: name, email, mobile, orders, total spent, account or guest; detail with addresses and orders | Search, open customer, open order | Empty: “No customers found” |
| S-35 | Settings | Store-wide options | Side menu → same page | Shipping tab: table of 27 governorates with fee and delivery on or off. Payments tab: COD on or off, COD limit, card on or off. Store info tab: name, phone, email, address, social links, return window (14 days) | Edit, save | At least one payment method must stay on. Negative fees rejected. Success toast “Settings saved” |

## Navigation map

Shoppers reach checkout in four steps from Home, and admins reach every admin screen from one side menu.

*Diagram: Shoppers reach checkout in four steps from Home; admins use one menu (navigation map · 34 screens in 4 areas)*

The header and footer (S-01) link to Home, categories, search, cart, sign in, account and Track order. The confirmation page (S-11) also links to Order detail (S-20) and Sign up (S-14). Emails (S-25) link to Order detail, Track order and Reset password.

## Functional requirements

36 requirements: 31 Must, 4 Should, 1 Could. FR-026 is no longer used. Each lists its journeys and screens, and acceptance criteria in Given / When / Then form. Must items include at least one failure case.

### Language and catalog

**FR-001 (Must; J-01; S-01)** The system shall show every page in Arabic (right-to-left) or English (left-to-right), switchable from the header, and remember the choice.

- Given a page in Arabic, when the shopper taps English, then the same page reloads in English, left-to-right, at the same position in the flow.
- Given the shopper chose English before, when they return within a year, then the site opens in English.
- Failure: given browser storage is blocked, when the shopper visits, then the site opens in Arabic with no error.

**FR-002 (Must; J-01, J-18; S-01, S-25, S-29)** The system shall hold all interface text, product content, emails and messages in both languages.

- Given a product, when the admin publishes it, then the name and description exist in Arabic and English.
- Failure: given the English name is empty, when the admin taps Publish, then publishing is blocked with “Add an English name”.

**FR-003 (Should; J-01; S-01)** The system shall give each language its own URL (/ar/… and /en/…) with hreflang tags.

- Given a product page, when opened at /en/, then it shows English and links to the /ar/ version.

**FR-004 (Must; J-02; S-02, S-03)** The system shall list published products by category, 24 per page, and show New arrivals (latest 12) and Best sellers (most units sold in 30 days) on the home page.

- Given 30 products in Dresses, when the shopper opens Dresses, then page 1 shows 24 and page 2 shows 6.
- Failure: given a product is unpublished, when anyone browses, then it does not appear.

**FR-005 (Must; J-02, J-03; S-03, S-04)** The system shall filter by size, colour, price range and subcategory, and sort by newest or price.

- Given filters Size M and 500–1,000 EGP, when applied, then only products with an in-stock M variant in that range show.
- Failure: given no product matches, when filters apply, then the empty state with Clear filters shows.

**FR-006 (Must; J-03; S-04)** The system shall search product names, descriptions and categories in both languages, for terms of 2 or more characters.

- Given a product named "قميص كتان" / “Linen shirt”, when the shopper searches “linen” or "كتان", then it appears in results.
- Failure: given a 1-character term, when submitted, then no search runs and a hint shows.

**FR-007 (Must; J-04; S-05)** The system shall show each colour and size variant with live stock status and block choosing sold-out variants.

- Given size L has 2 available, when chosen, then “Only 2 left” shows.
- Failure: given size S has 0 available, when the shopper taps it, then it cannot be selected.

**FR-008 (Should; J-04; S-06)** The system shall show a size chart for the product’s type.

- Given a product of type “Women tops”, when the shopper opens Size guide, then the Women tops chart shows in centimetres.

### Cart

**FR-009 (Must; J-04; S-05)** The system shall add a variant to the cart only when a colour and size are chosen, capped at available stock.

- Given M chosen, when Add to cart is tapped, then the cart count rises by the quantity.
- Failure: given no size chosen, when Add to cart is tapped, then “Choose a size” shows and nothing is added.
- Failure: given 3 available and 2 in the cart, when the shopper adds 2 more, then only 1 is added and “Only 3 available” shows.

**FR-010 (Must; J-05, J-09; S-07)** The system shall keep a guest cart in the browser for 30 days, keep a customer cart on the account, and merge them at sign-in.

- Given a guest cart with item A and a saved cart with item B, when the shopper signs in, then the cart holds A and B.
- Failure: given merged quantities exceed stock, when merging, then quantities are capped and the line is flagged.

**FR-011 (Must; J-05, J-06; S-07, S-09)** The system shall recheck price and stock when the cart opens and when an order is placed.

- Given a price changed from 900 to 850 EGP, when the cart opens, then the new price shows with “Price changed”.
- Failure: given an item sold out, when the shopper taps Checkout, then checkout is blocked until the line is removed.

### Checkout and payment

**FR-012 (Must; J-06; S-08)** The system shall accept guest checkout with name, Egyptian mobile (11 digits starting 01), email, governorate, city or area, street and building.

- Given all fields valid, when Continue is tapped, then Payment and review opens.
- Failure: given mobile “12345”, when Continue is tapped, then “Enter an 11-digit mobile number starting with 01” shows.

**FR-013 (Must; J-06, J-22; S-08, S-35)** The system shall add the shipping fee set for the chosen governorate and block governorates with delivery turned off.

- Given Giza’s fee is 60 EGP, when Giza is chosen, then 60 EGP is added to the total.
- Failure: given delivery to a governorate is off, when it is chosen, then “We don’t deliver here yet” shows and Continue is disabled.

**FR-014 (Must; J-06; S-09)** The system shall offer cash on delivery when it is turned on and the total is at or below the COD limit.

- Given a limit of 10,000 EGP and a total of 4,000 EGP, when payment options load, then COD shows.
- Failure: given a total of 12,000 EGP, when payment options load, then COD is hidden and only Card shows.

**FR-015 (Must; J-07; S-09, S-10, S-11)** The system shall take card payments only through the gateway’s hosted page, confirm them from the gateway’s signed server notification, and never store card numbers.

- Given a successful payment, when the gateway notifies the store, then the order is marked Paid.
- Failure: given a declined card, when the shopper returns, then S-09 shows “Payment didn’t go through. You were not charged” and the cart is unchanged.
- Failure: given a notification with a wrong signature, when received, then it is ignored and logged.

**FR-016 (Must; J-06, J-07; S-09, S-11)** The system shall create each order once, give it a unique number (e.g. 100245), and reserve its stock in the same step.

- Given a valid checkout, when Place order is tapped, then one order is created and available stock drops by the quantities.
- Failure: given a double tap or a resent request, when processed, then still only one order exists.
- Failure: given the last unit was taken by another order a moment earlier, when Place order is tapped, then no order is created and the shopper is sent to the cart with the line flagged.

**FR-017 (Must; J-07; S-11)** The system shall hold an unconfirmed card order as Payment pending for 15 minutes, then cancel it and release its stock.

- Given the gateway confirms within 15 minutes, when it does, then the order moves to Placed and Paid.
- Failure: given no confirmation after 15 minutes, when the time passes, then the order is Cancelled and stock is released.

### Accounts

**FR-018 (Must; J-08, J-09; S-13, S-14)** The system shall let shoppers sign up and sign in with email and password (8 or more characters), and pause sign-in for 15 minutes after 5 failures in 15 minutes.

- Given a new email, when the form is valid, then the account is created and signed in.
- Failure: given an email already in use, when submitted, then “An account with this email exists” shows.
- Failure: given 5 wrong passwords, when a 6th try is made within 15 minutes, then sign-in is paused.

**FR-019 (Must; J-10; S-15, S-16)** The system shall send a password reset link valid for 1 hour and one use, and sign out other sessions after a reset.

- Given a valid link, when a new password is saved, then the shopper is signed in and other sessions end.
- Failure: given a link older than 1 hour, when opened, then “This link has expired” shows.

**FR-020 (Must; J-11; S-17, S-18, S-08)** The system shall let customers edit their profile and save several addresses with one default, pre-selected at checkout.

- Given a default address, when checkout opens, then it is selected.
- Failure: given an address with an invalid mobile, when saved, then the same error as checkout shows.

**FR-021 (Must; J-16; S-17, S-22)** The system shall let customers delete their account after entering their password, removing personal data and keeping anonymised order records.

- Given no open orders, when deletion is confirmed, then the customer is signed out and can no longer sign in.
- Failure: given an order in Shipped status, when deletion is tried, then it is blocked with the reason.

### After purchase

**FR-022 (Must; J-12; S-12, S-19, S-20)** The system shall show order status to customers from their account and to guests by order number plus mobile.

- Given order 100245 with mobile 01012345678, when a guest enters both, then the order opens.
- Failure: given a wrong mobile, when submitted, then “We couldn’t find an order with these details” shows and no order data is revealed.

**FR-023 (Must; J-13; S-20)** The system shall let shoppers cancel an order in Placed or Confirmed status, return its stock, and refund card payments through the gateway.

- Given a Confirmed card order, when cancelled, then status is Cancelled, stock is returned and a full refund is requested.
- Failure: given a Shipped order, when the shopper opens it, then no Cancel button shows.

**FR-024 (Must; J-14; S-20, S-21)** The system shall accept return requests for delivered, non-final-sale items within 14 days of delivery.

- Given delivery 5 days ago, when the shopper submits a return for one item with a reason, then a return is created as Requested.
- Failure: given delivery 15 days ago, when the order opens, then Return items is hidden and “The return window ended on \[date\]” shows.

**FR-025 (Must; J-06, J-07, J-08, J-10, J-13, J-14, J-20, J-21; S-25)** The system shall send each transactional email in the language the shopper was using, and alert the store of each new order.

- Given an order placed in Arabic, when it is confirmed, then the confirmation email is in Arabic, right-to-left.
- Failure: given the email service is down, when sending fails, then it retries for up to 24 hours and the order is not affected.

### Admin

**FR-027 (Must; J-17; S-26)** The system shall restrict /admin to admin accounts and end admin sessions after 8 hours of inactivity.

- Given admin credentials, when signed in, then the Dashboard opens.
- Failure: given a customer account, when it tries /admin, then access is denied.

**FR-028 (Must; J-18; S-28, S-29)** The system shall let admins create, edit, publish, unpublish and delete draft products with photos and colour and size variants, each with a unique SKU.

- Given 2 colours and 4 sizes, when entered, then 8 variant rows are created.
- Failure: given a duplicate SKU, when saved, then “This SKU is already used” shows.
- Failure: given a photo over 5 MB, when uploaded, then it is rejected with the limit shown.

**FR-029 (Must; J-19; S-30)** The system shall track stock per variant as in stock, reserved and available (in stock minus reserved), and flag 5 or fewer available as low stock.

- Given a stock edit from 3 to 20, when saved, then the product page shows the variant as in stock.
- Failure: given a value of -2, when saved, then it is rejected.

**FR-030 (Must; J-20; S-31, S-32)** The system shall move orders only through valid steps (Placed → Confirmed → Shipped → Delivered, or to Cancelled before Delivered) and log each change with who and when.

- Given a Confirmed order, when the admin enters a tracking number and marks it Shipped, then status is Shipped and the shopper is emailed.
- Failure: given a Placed order, when the admin views it, then Mark delivered is not offered.

**FR-031 (Must; J-21; S-33)** The system shall let admins approve or reject returns, mark them received with a restock choice, and refund by gateway (card) or record a manual refund (COD).

- Given a received return for a card order, when Refund is tapped, then the gateway refund is sent and status becomes Refunded.
- Failure: given the gateway refund fails, when tapped, then status stays Received and the error shows with Retry.

**FR-032 (Must; J-22; S-35)** The system shall let admins set the fee and on or off for each of the 27 governorates, payment methods, the COD limit, store contact details and the return window.

- Given a new fee, when saved, then new checkouts use it and past orders keep their fee.
- Failure: given both payment methods turned off, when saved, then it is rejected.

**FR-033 (Should; J-23; S-34)** The system shall let admins search customers and guests by name, email or mobile and see their orders.

- Given a mobile number, when searched, then the matching customer and their orders show.

**FR-034 (Must; J-17, J-20; S-27)** The system shall show counts of orders to confirm and ship, returns to review and low-stock variants on the dashboard.

- Given 3 Placed orders, when the dashboard opens, then “To confirm: 3” shows and links to those orders.
- Failure: given the counts fail to load, when the dashboard opens, then each failed tile shows Retry while the rest still load.

**FR-035 (Should; J-20; S-32)** The system shall print a packing slip in Arabic with order number, items, address and COD amount due.

- Given a COD order, when Print is tapped, then the slip shows the amount to collect.

**FR-036 (Must; J-01; S-24)** The system shall show a helpful page for unknown links and server errors.

- Given /en/abc, when opened, then the 404 page shows with search and Go to home.
- Failure: given a server error, when a page fails, then the error page shows with Retry and the error is logged.

**FR-037 (Could; J-08; S-11)** The system shall offer guests to create an account from the confirmation page, pre-filled from their order.

- Given a guest order, when Save your details is tapped, then the sign-up form opens with name, email and mobile filled in.

## Data model

16 entities. Text that shoppers see is stored twice, as `_ar` and `_en` fields. Money is stored in piastres (whole numbers, 1 EGP = 100) to avoid rounding errors.

| Entity | Key fields (type) | Relationships | Read / write |
| --- | --- | --- | --- |
| User | id, name, email (unique), mobile, password\_hash, language (ar or en), marketing\_opt\_in (bool), role (customer or admin), status (active, deleted), created\_at | has many Address, Order, Cart (one) | Customer: own record. Admin: read all, write admin users |
| Address | id, user\_id, recipient\_name, mobile, governorate\_id, city\_area, street, building, floor, apartment, notes, is\_default (bool) | belongs to User and ShippingZone | Customer: own. Admin: read |
| Category | id, parent\_id, name\_ar, name\_en, slug, sort\_order, is\_active | has many Product; can have a parent Category | Public: read active. Admin: write |
| Product | id, category\_id, name\_ar, name\_en, description\_ar, description\_en, material\_care\_ar, material\_care\_en, price (int), compare\_at\_price (int, optional), product\_type, is\_final\_sale (bool), status (draft, published), created\_at | has many Variant, ProductImage | Public: read published. Admin: write |
| Variant | id, product\_id, colour\_ar, colour\_en, colour\_hex, size, sku (unique), stock\_on\_hand (int), stock\_reserved (int) | belongs to Product | Public: read available count. Admin: write stock |
| ProductImage | id, product\_id, url, alt\_ar, alt\_en, sort\_order | belongs to Product | Public: read. Admin: write |
| SizeChart | id, product\_type, rows (JSON of size → measurements in cm) | linked to Product by product\_type | Public: read. Admin: write (in code for version 1) |
| Cart | id, user\_id or guest\_token, updated\_at | has many CartItem | Owner only |
| CartItem | id, cart\_id, variant\_id, quantity | belongs to Cart, Variant | Owner only |
| Order | id, number (unique, sequential), user\_id (optional), contact name, email, mobile, address snapshot, governorate\_id, language, subtotal, shipping\_fee, total, payment\_method (cod, card), payment\_status (pending, paid, refunded, partially\_refunded, failed), status (payment\_pending, placed, confirmed, shipped, delivered, cancelled), courier\_tracking\_no, cancel\_reason, cod\_collected (bool), placed\_at, delivered\_at | has many OrderItem, OrderEvent, Payment, ReturnRequest | Customer or guest (number + mobile): read own, cancel. Admin: read, write status |
| OrderItem | id, order\_id, variant\_id, product name, colour and size snapshot (both languages), sku, unit\_price, quantity | belongs to Order | Same as Order |
| OrderEvent | id, order\_id, from\_status, to\_status, actor (customer, admin id, system), note, created\_at | belongs to Order | Admin: read. System: write |
| Payment | id, order\_id, gateway\_ref, amount, type (charge, refund), status, raw\_response, created\_at | belongs to Order | Admin: read. System: write |
| ReturnRequest | id, order\_id, items (order\_item\_id + quantity + restock flag), reason, comment, photo\_urls, refund\_method (card, bank, wallet), refund\_account (encrypted), status (requested, approved, rejected, received, refunded), admin\_note, refund\_reference, created\_at | belongs to Order | Customer: create, read own. Admin: write |
| ShippingZone | id, governorate\_ar, governorate\_en, fee (int), is\_active | used by Address, Order | Public: read active. Admin: write |
| StoreSettings | id (single row), cod\_enabled, cod\_limit, card\_enabled, return\_window\_days, store name, phone, email, address, social links | none | Public: read contact fields. Admin: write |

Order items, prices and addresses are copied at order time so later edits to products, fees or addresses never change past orders.

## Non-functional requirements

The site must be fast on mid-range Android phones over mobile data, since most Egyptian shoppers will arrive that way.

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-001 | Performance | Largest Contentful Paint under 2.5 s and Interaction to Next Paint under 200 ms on a mid-range Android phone over 4G, for Home, Category and Product pages (75th percentile) |
| NFR-002 | Performance | Product photos served in WebP at sizes matched to the screen, lazy-loaded below the fold; no page over 1.5 MB on first load |
| NFR-003 | Capacity | Handles 200 shoppers at once and 50 orders an hour without slowing down |
| NFR-004 | Security | HTTPS everywhere; passwords hashed with bcrypt or Argon2; admin panel and sign-in protected against brute force (FR-018); OWASP Top 10 checked before launch |
| NFR-005 | Payments | Card data handled only by the gateway; gateway notifications verified by signature (FR-015) |
| NFR-006 | Privacy | Privacy policy in both languages; marketing emails only with opt-in; refund bank or wallet details encrypted and deleted 90 days after the refund; follows Egypt’s Personal Data Protection Law (Law 151 of 2020) pending legal review |
| NFR-007 | Accessibility | WCAG 2.1 AA: labels on all fields, keyboard use, 4.5:1 text contrast, alt text in both languages, error messages announced to screen readers |
| NFR-008 | Localization | Full mirrored right-to-left layout for Arabic (icons, arrows, carousels, forms); an Arabic web font; no text built into images; every string in translation files, none hard-coded |
| NFR-009 | Browser support | Latest 2 versions of Chrome, Safari, Samsung Internet, Firefox and Edge; screens 360 px wide and up |
| NFR-010 | Reliability | 99.5% monthly uptime; daily database backups kept 30 days; a failed email or gateway call never loses an order |
| NFR-011 | SEO | Server-rendered pages, unique titles and descriptions per language, sitemap, structured product data, hreflang (FR-003) |
| NFR-012 | Monitoring | Errors and failed payments logged and alerted to the store by email |

## Analytics

Twelve events are enough to measure all five goals; each carries the language and device type.

| Event | When it fires | Measures |
| --- | --- | --- |
| page\_view | Any page loads | Traffic base for G1 |
| language\_switched | Language changed (FR-001) | G3 |
| search | Search submitted, with result count (FR-006) | Catalog findability |
| filter\_applied | Filter or sort used (FR-005) | Catalog findability |
| product\_viewed | Product page opens | Funnel step for G1 |
| add\_to\_cart | Item added (FR-009) | Funnel step for G1 |
| checkout\_started | Delivery details page opens | G2 |
| payment\_selected | COD or Card chosen | G1, G2, G5 |
| order\_placed | Order created, with total and payment method (FR-016) | G1, G2 |
| payment\_failed | Card payment declined or cancelled (FR-015) | G2 |
| order\_status\_changed | Admin moves an order, including COD refused (FR-030) | G4, G5 |
| return\_requested | Return submitted (FR-024) | Return rate |

The privacy-friendly analytics tool loads only after cookie consent where consent is needed.

## Risks, dependencies and open questions

The biggest risk is cash-on-delivery orders that are refused at the door, which cost the shipping fee both ways.

| Risk | Effect | Mitigation |
| --- | --- | --- |
| COD orders refused on delivery | Lost shipping fees and stock tied up | Staff confirm COD orders by phone before shipping (J-20), COD limit (FR-014), track refusal rate (G5) |
| Overselling the last item | Cancelled orders, unhappy shoppers | Stock reserved at order time (FR-016), rechecked in cart (FR-011) |
| Poor Arabic layout | Lost trust with most shoppers | Arabic is the default and is designed first; test every screen in both languages (NFR-008) |
| Gateway outage | No card orders | COD stays available; failed payments alerted (NFR-012) |
| Wrong sizes cause many returns | Return costs | Size guide per product type (FR-008); track return reasons |
| Manual COD refunds forgotten | Complaints | Returns tab shows Received returns waiting for refund (S-33) |

**Dependencies:** an Egyptian payment gateway account with hosted payment page and refunds; one courier contract with rates per governorate; an email service for transactional email; web hosting with a CDN; product photos and Arabic and English product copy; legal review of terms, privacy and returns policy.

**Open questions**

- [ ] Which payment gateway and courier will the store use? This sets card types, fees and tracking links.
- [ ] Is 14 days the right return window, and who pays return shipping?
- [ ] What COD limit and shipping fees per governorate should launch with?
- [ ] Should guests also be able to cancel online, or only by contacting the store? (Assumed yes, through Track order.)
- [ ] Store name, logo and brand colours.
- [ ] Will someone translate product copy, or will the store write both languages?

## Traceability matrix

Every journey maps to at least one screen and requirement, and all 34 screens and 36 requirements appear below.

| Journey | Screens | Functional requirements |
| --- | --- | --- |
| J-01 First visit and language | S-01, S-02, S-05, S-24 | FR-001, FR-002, FR-003, FR-004, FR-036 |
| J-02 Browse and filter | S-01, S-03, S-05 | FR-004, FR-005 |
| J-03 Search | S-01, S-04, S-05 | FR-005, FR-006 |
| J-04 View product, add to cart | S-01, S-05, S-06 | FR-007, FR-008, FR-009 |
| J-05 Manage cart | S-07, S-08 | FR-010, FR-011 |
| J-06 Checkout with COD | S-07, S-08, S-09, S-11, S-25 | FR-011, FR-012, FR-013, FR-014, FR-016, FR-025 |
| J-07 Checkout with card | S-09, S-10, S-11, S-25 | FR-015, FR-016, FR-017, FR-025 |
| J-08 Sign up | S-01, S-11, S-14, S-25 | FR-018, FR-025, FR-037 |
| J-09 Sign in | S-07, S-13 | FR-010, FR-018 |
| J-10 Reset password | S-15, S-16, S-17, S-25 | FR-019, FR-025 |
| J-11 Profile and addresses | S-08, S-17, S-18 | FR-020 |
| J-12 Track order | S-12, S-19, S-20 | FR-022 |
| J-13 Cancel order | S-20, S-25 | FR-023, FR-025 |
| J-14 Request return | S-20, S-21, S-25 | FR-024, FR-025 |
| J-16 Delete account | S-02, S-17, S-22 | FR-021 |
| J-17 Admin sign-in | S-15, S-16, S-26, S-27 | FR-027, FR-034 |
| J-18 Add or edit product | S-03, S-28, S-29 | FR-002, FR-028 |
| J-19 Update stock | S-05, S-30 | FR-029 |
| J-20 Process order | S-25, S-31, S-32 | FR-025, FR-030, FR-034, FR-035 |
| J-21 Handle return | S-25, S-33 | FR-025, FR-031 |
| J-22 Store settings | S-08, S-35 | FR-013, FR-032 |
| J-23 Look up customer | S-32, S-34 | FR-033 |
