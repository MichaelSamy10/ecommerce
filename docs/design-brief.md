# Daily Wear: build brief

> The original brief from the design handoff, kept for reference (design tokens, design files, sample images, behaviour in the designs). Some decisions have changed since: **English is now the default language**, not Arabic. Where this brief and the root `CLAUDE.md` disagree, `CLAUDE.md` wins. The design mockups it mentions are in `handoff/design/`, kept locally and not in git.

**Daily Wear** is a bilingual (English and Arabic) web store where one Egyptian clothing store sells its own products, with cash on delivery or card. The full product spec is [PRD.md](PRD.md). It is the source of truth for scope, rules and acceptance criteria. Version 1 is deliberately simple: one store, web only, a small admin panel.

## Before writing code

1. Read [PRD.md](PRD.md) in full: journeys (J-xx), screens (S-xx), functional requirements (FR-xxx), data model, and non-functional requirements (NFR-xxx).
2. Read the design files in `handoff/design/` for layout and visual style (see "Design files" below).
3. Propose a tech stack and a project structure, and wait for approval before scaffolding.
4. Build in small steps. Confirm each step before moving on, and keep tests minimal.

## Design files

`handoff/design/` holds the screens from a design canvas as `.dc.html` files. They are visual references, not production code:
- `{{name}}` placeholders, `<sc-for>` / `<sc-if>` tags and the `class Component extends DCLogic` script belong to the design tool and won't run in a browser.
- Read them for structure, spacing, copy, colours, states and behaviour, then rebuild with the project's own components.
- `canvas.json` lists every screen with its title.

| Design file | Screen | PRD |
| --- | --- | --- |
| HomeEN / Main (Arabic) | Home, mobile | S-01, S-02 |
| CategoryEN / Category | Category with filters and sort | S-03 |
| ProductEN / Product | Product: colour, size, stock, add to cart | S-05 |
| CartEN / Cart | Cart, with a changed-price flag | S-07 |
| CheckoutEN / Checkout | Checkout: delivery details, fee by governorate | S-08 |
| PaymentEN / Payment | Checkout: payment (COD or card) and review | S-09 |
| ConfirmationEN / Confirmation | Order confirmation | S-11 |
| HomeDesktopEN / HomeDesktop | Home, desktop | S-02 |
| ProductDesktop | Product, desktop (English) | S-05 |
| AdminDashboard | Admin dashboard | S-27 |
| AdminOrder | Admin order detail and status flow | S-32 |

The English screens are the main design. The Arabic screens (files without `EN`) are the right-to-left reference: same layout, mirrored. Screens not designed yet (sign-in, account, returns, the rest of admin) follow the same look and the PRD's screen inventory.

All product names, prices, customers and figures in the designs are sample data. `[STORE PHONE]` and `[STORE EMAIL]` are still placeholders.

## Brand

- The store name is **Daily Wear**, written in English letters in both languages (also on the Arabic screens). Keep it identical in `en` and `ar` translation files, and never translate it.

## Sample product images

`handoff/design/images/` holds simple SVG clothing illustrations used as test product photos. Use them as seed data for development, and replace them with real photos before launch. Product images are 600×800 (3:4 portrait). `hero-rail.svg` is the 1200×900 home banner.

| File | Sample product |
| --- | --- |
| linen-dress-beige / -olive / -black | Linen dress, three colours (product page switches photo by colour) |
| pleated-dress-pink | Pleated dress |
| ribbed-dress-grey | Ribbed knit dress |
| belted-dress-red | Belted dress |
| polka-dress-teal | Polka-dot dress |
| rust-shirt-dress | Shirt dress |
| men-shirt-blue / men-shirt-white | Men's shirt |
| striped-shirt | Striped shirt |
| denim-jacket | Denim jacket |
| trousers-khaki | Trousers |
| kids-tee-teal / kids-tee-yellow | Kids' T-shirt |
| hero-rail | Home banner (clothes rail) |

## Design tokens

| Token | Value | Use |
| --- | --- | --- |
| ground | #F7F3EE | page background |
| surface | #FFFFFF | cards, header, forms |
| ink | #1C1B19 | text, primary buttons, footer |
| muted | #5A544C | secondary text (passes 4.5:1 on ground) |
| line | #E4DDD3 | dividers, borders |
| field border | #D6CEC2 | inputs |
| accent | #0E5A52 | links, selected states, badges, progress |
| accent soft | #E3EEEC | info chips, success notes |
| sale / error | #B4442B | sale prices, errors, low stock |
| warning soft | #FBEDE4 (text #8A3B2A) | flags such as "Price changed" |

- Fonts (Google Fonts): **Alexandria** for headings and the wordmark, and **IBM Plex Sans Arabic** for body text. Both cover Latin and Arabic, so one set serves both languages.
- Radius: 12 px for buttons and inputs, 16 px for cards, 999 px for pills.
- Touch targets are at least 44 px. Mobile designs are 390 px wide, and desktop content sits in a container up to 1280 px.
- Icons: simple stroke icons, 1.75 stroke width. No emoji.

## Language and right-to-left (FR-001 to FR-003, NFR-008)

- ~~Arabic is the default language.~~ English is the default (decided later). URLs are `/ar/...` and `/en/...`, with hreflang tags.
- Every string lives in translation files (`en`, `ar`). None are written into components.
- Set `lang` and `dir` on `<html>`: `ar` with `rtl`, `en` with `ltr`.
- Use logical CSS only (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`). Never left or right.
- Mirror directional icons (back arrows, return arrows) in right-to-left. Don't mirror logos, play icons or numbers.
- Prices use Western digits in both languages: `1,250 EGP` and `1,250 ج.م`. Money is stored in piastres as whole numbers (1 EGP = 100).
- Phone numbers and emails are shown left to right, even inside Arabic text.

## Behaviour already shown in the designs

- Product: picking a size is required. Sold-out sizes are crossed out and disabled. Show "Only N left" at 5 or fewer, and cap the quantity at available stock.
- Category: removable filter chips plus Clear all. The product count updates.
- Checkout: the fee follows the governorate. A governorate with delivery off shows a message and blocks Continue.
- Payment: the button reads "Place order" for COD and "Pay now" for card. Card goes to the gateway's hosted page.
- Admin order: only the next valid status is offered. A tracking number is required before Shipped, and each change is logged with who and when.

## Not in version 1

Mobile apps, a marketplace, wishlists, reviews, promo codes, loyalty, wallet payments, SMS or WhatsApp, live chat, other currencies, delivery outside Egypt, multiple staff roles. See the PRD's non-goals.
