import { describe, expect, it } from "vitest";
import { cairoDay, cairoDayStart, cairoMonthStart } from "./dates";

describe("days and months in Cairo", () => {
  it("start at midnight there, in winter (+2) and summer time (+3)", () => {
    expect(cairoDayStart(new Date("2026-12-29T22:30:00Z")).toISOString()).toBe("2026-12-29T22:00:00.000Z");
    expect(cairoDayStart(new Date("2026-12-29T21:30:00Z")).toISOString()).toBe("2026-12-28T22:00:00.000Z");
    expect(cairoDayStart(new Date("2026-07-15T12:00:00Z")).toISOString()).toBe("2026-07-14T21:00:00.000Z");
    expect(cairoMonthStart(new Date("2026-07-15T12:00:00Z")).toISOString()).toBe("2026-06-30T21:00:00.000Z");
  });
});

describe("cairoDay (J-20)", () => {
  it("reads a date field as a day in Cairo, winter and summer", () => {
    expect(cairoDay("2026-12-29")?.toISOString()).toBe("2026-12-28T22:00:00.000Z");
    expect(cairoDay("2026-07-31", 1)?.toISOString()).toBe("2026-07-31T21:00:00.000Z");
  });
  it("refuses anything else", () => {
    for (const text of ["", "2026-02-30", "2026-13-01", "29/12/2026", "0026-01-01"]) expect(cairoDay(text)).toBeNull();
  });
});
