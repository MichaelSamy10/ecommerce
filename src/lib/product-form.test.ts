import { describe, expect, it } from "vitest";
import { parseEgp } from "./money";
import { checkProduct, slugify, suggestSku, type ProductInput } from "./product-form";

const product: ProductInput = {
  nameEn: "Linen dress", nameAr: "فستان كتان", descriptionEn: "", descriptionAr: "", materialCareEn: "", materialCareAr: "",
  categoryId: 2, productType: null, price: "1250", compareAt: "", isFinalSale: false,
  photos: [{ url: "/api/media/x", colour: null }],
  colours: [{ key: "a", nameEn: "Red", nameAr: "أحمر", hex: "#aa0000" }, { key: "b", nameEn: "Blue", nameAr: "أزرق", hex: "#0000aa" }],
  sizes: ["M", "S"],
  variants: ["a", "b"].flatMap((colour) => ["S", "M"].map((size) => ({ id: null, colour, size, sku: `d-${colour}-${size}`, stock: "٣", stockBefore: null }))),
};
const errorsOf = (change: Partial<ProductInput>, publish = true) => {
  const r = checkProduct({ ...product, ...change }, publish);
  return r.ok ? {} : r.errors;
};

describe("checkProduct (FR-028)", () => {
  it("gives one row per colour and size, sizes in order, prices in piastres", () => {
    const r = checkProduct(product, true);
    expect(r.ok && r.value.price).toBe(125000);
    expect(r.ok && r.value.variants.map((v) => `${v.sku} ${v.stock}`)).toEqual(["D-A-S 3", "D-A-M 3", "D-B-S 3", "D-B-M 3"]);
  });
  it("lets a draft be unfinished, but not a published product", () => {
    const empty = { nameAr: "", price: "", photos: [], colours: [], sizes: [], variants: [] };
    expect(errorsOf(empty, false)).toEqual({});
    expect(errorsOf(empty)).toEqual({ nameAr: "required", price: "price", photos: "noPhotos", colours: "noColours", sizes: "noSizes" });
    expect(errorsOf({ nameEn: " ", nameAr: "" }, false)).toEqual({ nameEn: "required" });
  });
  it("finds wrong prices, repeated SKUs and colours, and stock that isn't a whole number", () => {
    expect(errorsOf({ price: "12.345", compareAt: "abc" })).toEqual({ price: "price", compareAt: "compareAt" });
    expect(errorsOf({ compareAt: "1000" })).toEqual({ compareAt: "compareAt" });
    const variants = product.variants.map((v, i) => (i === 1 ? { ...v, sku: "D-A-S", stock: "-2" } : v));
    expect(errorsOf({ variants })).toEqual({ "sku:a|M": "skuUsed", "stock:a|M": "stock" });
    expect(errorsOf({ colours: [product.colours[0], { ...product.colours[1], nameEn: "red" }] })).toEqual({ "colour:b": "colourTwice" });
  });
});

describe("small helpers", () => {
  it("read prices, and suggest SKUs and addresses", () => {
    expect([parseEgp("1,250.5"), parseEgp("٩٩"), parseEgp("-1"), parseEgp("")]).toEqual([125050, 9900, null, null]);
    expect(suggestSku("Wide linen dress", "Olive green", "M")).toBe("WLD-OLI-M");
    expect(slugify("Women’s Linen Dress!")).toBe("womens-linen-dress");
    expect(slugify("فستان")).toBe("");
  });
});
