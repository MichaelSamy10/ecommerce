# The Add product form

What each input on **Admin → Products → Add product** does (`/en/admin/products/new`). The same form edits a product.

Code: [ProductEditor.tsx](../src/components/admin/products/ProductEditor.tsx) (the form), [PhotoList.tsx](../src/components/admin/products/PhotoList.tsx) (photos), [VariantFields.tsx](../src/components/admin/products/VariantFields.tsx) (colours, sizes, SKU and stock). The rules are in [src/lib/product-form.ts](../src/lib/product-form.ts) and saving is in [src/server/admin/product-actions.ts](../src/server/admin/product-actions.ts). Labels are under `admin.editor` in `messages/en.json` and `messages/ar.json`.

## Name and description

One tab for English, one for Arabic.

| Input | Required | What it does |
|---|---|---|
| Name | Yes, in both languages (up to 120 characters) | The title on the product page, product cards, cart and emails. The page address comes from the English name, e.g. `/p/wide-linen-dress`. After the first publish the address never changes, even if you rename the product. |
| Description | No | The "Description" text on the product page |
| Material and care | No | The "Material and care" section on the product page |

## Photos

| Input | What it does |
|---|---|
| Add photos | JPG, PNG or WebP, 5 MB each, 12 at most. At least one is needed to publish. |
| Order (drag or arrows) | The first photo is the main one, shown on product cards |
| Colour shown in photo | Links the photo to a colour: choosing that colour on the product page shows its photos. "Any colour" shows it for every colour. |

## Colours

| Input | What it does |
|---|---|
| Colour shown | The swatch shoppers click on the product page |
| Colour in English / in Arabic | The colour's name in each language. Both required. The English name uses English letters. A colour can't be added twice. |

At least one colour is needed.

## Sizes

Type a size and press **Add size**, or use a preset: Women XS–XL, Men S–XXL, Kids 4Y–10Y. At least one size is needed.

## SKU and stock

One row for every colour and size.

| Input | What it does |
|---|---|
| SKU | The stock code of that colour and size, e.g. `WLD-OLI-M`. Suggested from the name, colour and size, and you can change it. Saved in capitals. Each SKU must be unique across the store. |
| In stock | How many pieces you have: a whole number, 0 or more. At 0 that size shows "Out of stock". The Inventory page edits the same number. |

## Category and price

| Input | Required | What it does |
|---|---|---|
| Category | Yes | Where the product is listed, e.g. Women → Dresses |
| Price (EGP) | Yes, above 0 | The selling price |
| Price before sale (EGP) | No | Must be higher than the price. When filled, the store shows it crossed out next to the price, as a sale. |
| Size guide | No | Which size chart opens from the product page (women's dresses, men's tops…), or none |
| Final sale | No | When ticked, the product can't be returned, and the product page says so |

## Buttons

| Button | What it does |
|---|---|
| Save draft | Saves without putting the product on the store |
| Save / Publish | Puts it on the store. Every rule above is checked first, and each problem shows next to its field. |
| Delete draft | Deletes a product that was never published, with its photos, colours and sizes. Can't be undone. |
