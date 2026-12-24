import { describe, expect, it } from "vitest";
import { summarise, withLineQuantity, type CartLine } from "./cart";

const line = (id: number, price: number, quantity: number, unavailable = false): CartLine => ({
  id,
  slug: `p${id}`,
  name: { ar: "", en: `P${id}` },
  colour: { ar: "", en: "Beige" },
  size: "M",
  image: null,
  price,
  previousPrice: null,
  quantity,
  available: unavailable ? 0 : 10,
  unavailable,
  loweredFrom: null,
});

describe("summarise", () => {
  it("adds up count and subtotal", () => {
    expect(summarise([line(1, 125000, 2), line(2, 85000, 1)])).toMatchObject({ count: 3, subtotal: 335000, blocked: false });
  });

  it("leaves unavailable lines out of the subtotal and blocks checkout (FR-011)", () => {
    expect(summarise([line(1, 125000, 1), line(2, 140000, 1, true)])).toMatchObject({ subtotal: 125000, blocked: true });
  });
});

describe("withLineQuantity", () => {
  const cart = summarise([line(1, 125000, 1), line(2, 85000, 1)]);

  it("changes one line and the totals", () => {
    expect(withLineQuantity(cart, 1, 3)).toMatchObject({ count: 4, subtotal: 460000 });
  });

  it("removes the line at quantity 0", () => {
    const next = withLineQuantity(cart, 2, 0);
    expect(next.lines.map((l) => l.id)).toEqual([1]);
    expect(next.subtotal).toBe(125000);
  });
});
