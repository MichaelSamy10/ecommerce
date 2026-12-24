import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  clearFilters,
  colourKey,
  compareSizes,
  pageCount,
  pageWindow,
  parseListingQuery,
  queryKey,
  toggle,
} from "./listing";

describe("listing query", () => {
  it("reads filters from the URL and writes them back in one canonical order", () => {
    const q = parseListingQuery(new URLSearchParams("sort=price-asc&size=M&min=500&size=L&max=1000&colour=beige&page=2"));
    expect(q).toEqual({ sizes: ["L", "M"], colours: ["beige"], subs: [], min: 500, max: 1000, sort: "price-asc", page: 2 });
    expect(queryKey(q)).toBe("size=L&size=M&colour=beige&min=500&max=1000&sort=price-asc&page=2");
    // Same filters given as a Next.js searchParams object give the same key.
    expect(queryKey(parseListingQuery({ size: ["M", "L"], colour: "beige", min: "500", max: "1000", sort: "price-asc", page: "2" }))).toBe(
      queryKey(q),
    );
  });

  it("drops invalid values instead of failing", () => {
    const q = parseListingQuery(new URLSearchParams("sort=cheapest&page=-3&min=abc&max=1e9"));
    expect(q).toMatchObject({ sort: "newest", page: 1, min: null, max: null });
    expect(queryKey(q)).toBe("");
  });

  it("swaps a reversed price range", () => {
    expect(parseListingQuery(new URLSearchParams("min=1500&max=500"))).toMatchObject({ min: 500, max: 1500 });
  });

  it("goes back to page 1 when a filter changes, and keeps the sort when clearing", () => {
    const q = parseListingQuery(new URLSearchParams("size=M&sort=price-desc&page=3"));
    expect(toggle(q, "sizes", "S")).toMatchObject({ sizes: ["M", "S"], page: 1 });
    expect(toggle(q, "sizes", "M").sizes).toEqual([]);
    expect(activeFilterCount(q)).toBe(1);
    expect(clearFilters(q)).toMatchObject({ sizes: [], sort: "price-desc", page: 1 });
  });
});

describe("pages", () => {
  it("splits 30 products into a page of 24 and a page of 6 (FR-004)", () => {
    expect(pageCount(30)).toBe(2);
    expect(pageCount(24)).toBe(1);
    expect(pageCount(0)).toBe(1);
  });

  it("shows first, last and neighbours, with gaps", () => {
    expect(pageWindow(1, 2)).toEqual([1, 2]);
    expect(pageWindow(5, 9)).toEqual([1, null, 4, 5, 6, null, 9]);
    expect(pageWindow(2, 9)).toEqual([1, 2, 3, null, 9]);
  });
});

describe("sizes and colours", () => {
  it("orders sizes the way shoppers expect", () => {
    expect(["XL", "S", "10Y", "M", "4Y", "XS"].sort(compareSizes)).toEqual(["XS", "S", "M", "XL", "4Y", "10Y"]);
  });

  it("turns colour names into URL keys", () => {
    expect(colourKey("Blue stripe")).toBe("blue-stripe");
    expect(colourKey("Beige")).toBe("beige");
  });
});
