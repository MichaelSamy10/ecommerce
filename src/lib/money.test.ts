import { describe, expect, it } from "vitest";
import { formatAmount } from "./money";

describe("formatAmount", () => {
  it("uses Western digits and thousands separators", () => {
    expect(formatAmount(125000)).toBe("1,250");
    expect(formatAmount(35000)).toBe("350");
  });
  it("shows piastres only when there are some", () => {
    expect(formatAmount(125050)).toBe("1,250.50");
  });
  it("rejects fractional piastres", () => {
    expect(() => formatAmount(10.5)).toThrow();
  });
});
