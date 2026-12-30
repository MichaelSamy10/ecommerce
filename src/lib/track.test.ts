import { describe, expect, it } from "vitest";
import { checkTrack } from "./track";

describe("track order (FR-022)", () => {
  it("accepts the number as people write it", () => {
    expect(checkTrack({ number: " #100245 ", mobile: "010 1234 5678" })).toEqual({ ok: true, value: { number: "100245", mobile: "01012345678" } });
    expect(checkTrack({ number: "١٠٠٢٤٥", mobile: "٠١٠١٢٣٤٥٦٧٨" })).toEqual({ ok: true, value: { number: "100245", mobile: "01012345678" } });
  });
  it("names what is wrong", () => {
    expect(checkTrack({ number: "DW-1", mobile: "" })).toEqual({ ok: false, errors: { number: "orderNumber", mobile: "required" } });
  });
});
