import { describe, expect, it } from "vitest";
import { checkReturn, isEgyptianIban, returnWindow } from "./returns";

const day = 86_400_000;
const now = new Date("2026-12-30T10:00:00Z");
const order = (daysAgo: number, item = {}) => ({
  status: "delivered",
  deliveredAt: new Date(now.getTime() - daysAgo * day),
  items: [{ quantity: 2, finalSale: false, returned: 0, ...item }],
});

describe("returnWindow (FR-024)", () => {
  it("is open for 14 days after delivery, then says when it ended", () => {
    expect(returnWindow(order(5), 14, now)?.state).toBe("open");
    expect(returnWindow(order(15), 14, now)).toEqual({ state: "ended", on: new Date(now.getTime() - day) });
  });
  it("is closed for final sale and for items already sent back", () => {
    expect(returnWindow(order(1, { finalSale: true }), 14, now)).toEqual({ state: "finalSale" });
    expect(returnWindow(order(1, { returned: 1 }), 14, now)?.state).toBe("open");
    expect(returnWindow(order(1, { returned: 2 }), 14, now)).toEqual({ state: "nothingLeft" });
  });
  it("does not exist before delivery", () => {
    expect(returnWindow({ ...order(0), status: "shipped", deliveredAt: null }, 14, now)).toBeNull();
  });
});

describe("checkReturn", () => {
  const good = { items: [{ id: 1, quantity: 1 }], reason: "wrong_size", comment: "", method: "wallet", account: "٠١٠ 1234 5678" };
  it("cleans the account and accepts a card refund without one", () => {
    expect(checkReturn(good)).toMatchObject({ ok: true, value: { account: "01012345678" } });
    expect(checkReturn({ ...good, method: "card", account: "ignored" })).toMatchObject({ ok: true, value: { account: "" } });
  });
  it("names what is missing or wrong", () => {
    expect(checkReturn({ ...good, items: [], reason: "", account: "" })).toEqual({ ok: false, errors: { items: "noItems", reason: "required", account: "required" } });
    expect(checkReturn({ ...good, account: "" })).toEqual({ ok: false, errors: { account: "required" } });
    expect(checkReturn({ ...good, method: "bank", account: "EG380019000500000000263180003" })).toEqual({ ok: false, errors: { account: "iban" } });
  });
  it("checks an IBAN's digits", () => {
    expect(isEgyptianIban("EG380019000500000000263180002")).toBe(true);
    expect(isEgyptianIban("EG380019000500000000263180003")).toBe(false);
    expect(isEgyptianIban("GB82WEST12345698765432")).toBe(false);
  });
});
