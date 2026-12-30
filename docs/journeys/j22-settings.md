# J-22 · Store settings

Branch `journey/j22-settings` · PRD: J-22, S-34

## What's new

- **Settings** (`/en/admin/settings`) in the admin menu, with three tabs:
  - **Shipping:** the 27 governorates, each with its delivery fee and a "deliver here" switch. A governorate turned off shows "(no delivery yet)" in checkout. At least one must stay on.
  - **Payments:** cash on delivery on or off, with an optional order limit, and card on or off. At least one method must stay on. If card is on but the Paymob keys aren't set, a warning says card payment won't show.
  - **Store info:** phone, email, address in English and Arabic, Instagram, Facebook and TikTok links, and the return window (1 to 60 days).
- **Every form** checks its values before saving (a negative fee, a wrong link, an empty phone) and shows the problem next to the field. Leaving with unsaved changes asks first.
- **The store updates at once** after a save: footer contact details and links, checkout fees and payment methods, and the return window on product pages, in the announcement bar and on the home page strip (those two always said 14 days before).

## Try it

Sign in at `/en/admin`, open Settings. Change a delivery fee, then pick that governorate in checkout.

## New files

| File | What it is |
|---|---|
| `src/app/[locale]/admin/(panel)/settings/` | The settings page and its tabs |
| [src/components/admin/settings/](../../src/components/admin/settings/) | The Shipping, Payments and Store info forms, the save bar and the switch |
| [src/lib/settings-form.ts](../../src/lib/settings-form.ts) | Checks for each form (with unit tests) |
| [src/server/admin/settings.ts](../../src/server/admin/settings.ts), [settings-actions.ts](../../src/server/admin/settings-actions.ts) | Reading and saving settings |
| [e2e/j22-settings.spec.ts](../../e2e/j22-settings.spec.ts) | Tests |

## Fixed on the way

Saving settings re-renders every page in the background, and that showed a hidden bug: some pages read their address outside a loading boundary, so the background re-render failed and they kept showing old content (for example an old footer). This already existed on the live site. Fixed in:

- the header links (`NavLink`, `LanguageSwitch`, `AccountLink`, `MobileHeaderBar`)
- the category pages (`/c/[department]`, `/c/[department]/[category]`)
- the product page (`/p/[slug]`), which also gets a loading skeleton

## Checks

typecheck, lint, 96 unit tests, build. Full e2e: 129 passed. The 4 that failed depend on local data, as in J-21: no orders in the last 30 days (J-01 best sellers), and the long knit dress XS no longer sold out (J-02, J-04, J-05). No database change: the tables already existed.
