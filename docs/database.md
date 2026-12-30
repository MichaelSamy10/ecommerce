# Daily Wear · Database tables

PostgreSQL, defined in `prisma/schema.prisma`. Money is in piastres (100 = 1 EGP). The "Edited from" column says where each table is changed today.

## Catalog

| Table | What it holds | Edited from |
|---|---|---|
| `categories` | Departments (Women, Men, Kids) and their subcategories (Dresses, Shirts…), in both languages | Seed only |
| `products` | One product: names and descriptions (en/ar), price, price before sale, final sale, draft or published | Admin → Products |
| `variants` | One colour + size of a product: SKU, **stock on hand**, **stock reserved** by open orders | Admin → Products, Inventory |
| `product_images` | A product's photos, in order, and which colour each shows | Admin → Products |
| `size_charts` | Size guide per product type, in cm | Seed only |
| `media` | Uploaded photos (product photos, and customers' return photos, which only admins can see) | Admin → Products, return form |

## Shopping and orders

| Table | What it holds | Edited from |
|---|---|---|
| `carts` | A shopper's cart: a guest's (by cookie, 30 days) or an account's, plus delivery details typed at checkout | The store |
| `cart_items` | What is in a cart: variant and quantity | The store |
| `orders` | One order: number, contact, address copy, governorate, totals, payment method and status, order status, tracking number | Checkout, Admin → Orders, Admin → Customers (guests are their orders, grouped by email) |
| `order_items` | What was ordered, **copied** at order time (name, colour, size, price), so later edits never change past orders | Checkout |
| `order_events` | An order's history: each status change or note, who did it and when | Admin → Orders, Returns |
| `payments` | Card payments and refunds through Paymob: amount, result, Paymob ids. No card numbers | Checkout, refunds |
| `return_requests` | A return: reason, comment, status, refund method, encrypted IBAN or wallet number, refund amount and reference | Return form, Admin → Returns |
| `return_items` | Which items and how many are returned, and whether each went back in stock | Return form, Admin → Returns |

## Accounts

| Table | What it holds | Edited from |
|---|---|---|
| `users` | Customer and admin accounts: name, email, mobile, password hash, role, marketing choice | Sign up, My account, `npm run admin:add` · read in Admin → Customers |
| `addresses` | Saved delivery addresses of an account; one is the default | My account → Addresses · read in Admin → Customers |
| `sessions` | Who is signed in (only a hash of the cookie is stored) | Sign in and sign out |
| `password_resets` | One-time "choose a new password" links, valid 1 hour | Forgot password |
| `sign_in_attempts` | Failed tries, to pause sign-in after 5 wrong passwords | Sign in, Track order |

## Store settings

| Table | What it holds | Edited from |
|---|---|---|
| `shipping_zones` | The 27 governorates: delivery fee and delivery on or off | Admin → Settings → Shipping |
| `store_settings` | One row: cash on delivery on or off and its limit, card on or off, return window (14 days), phone, email, address, social links | Admin → Settings → Payments and Store info |

## Rules worth knowing

- **Never run the seed on the live database**: it deletes every order.
- **Available to sell** = stock on hand − stock reserved. Reserved units leave the shelf when the order is marked Shipped.
- **IBAN and wallet numbers** are encrypted, and deleted 90 days after the refund.
- **Deleting a product** keeps its past orders readable, because `order_items` holds copies.
