import { describe, expect, it } from "vitest";
import { addableQuantity, availableUnits, stockStatus } from "./stock";

describe("stockStatus", () => {
  it("says low at 5 or fewer and out at 0", () => {
    expect(stockStatus(0)).toBe("out");
    expect(stockStatus(1)).toBe("low");
    expect(stockStatus(5)).toBe("low");
    expect(stockStatus(6)).toBe("in");
  });
});

describe("availableUnits", () => {
  it("subtracts reserved units and never goes below 0", () => {
    expect(availableUnits({ stockOnHand: 6, stockReserved: 2 })).toBe(4);
    expect(availableUnits({ stockOnHand: 1, stockReserved: 3 })).toBe(0);
  });
});

describe("addableQuantity", () => {
  it("adds everything when stock allows", () => {
    expect(addableQuantity(2, 12, 0)).toBe(2);
  });

  it("caps at the stock left after what is already in the cart (FR-009)", () => {
    // 3 available, 2 in the cart, 2 more asked for: only 1 is added.
    expect(addableQuantity(2, 3, 2)).toBe(1);
    expect(addableQuantity(1, 3, 3)).toBe(0);
  });

  it("adds nothing for a sold-out variant", () => {
    expect(addableQuantity(1, 0, 0)).toBe(0);
  });
});
