import { describe, expect, it } from "vitest";
import { checkPayments, checkShipping, checkStoreInfo, type StoreInfoInput } from "./settings-form";

describe("shipping settings (J-22)", () => {
  it("reads fees in pounds, Arabic digits included", () => {
    expect(checkShipping([{ code: "giza", fee: "60", active: true }, { code: "cairo", fee: "٤٥٫٥", active: false }])).toEqual({
      ok: true,
      value: [{ code: "giza", fee: 6000, active: true }, { code: "cairo", fee: 4550, active: false }],
    });
  });
  it("rejects a negative, empty or odd fee, by governorate", () => {
    const r = checkShipping([{ code: "giza", fee: "-5", active: true }, { code: "cairo", fee: "", active: true }, { code: "luxor", fee: "5.555", active: true }]);
    expect(r).toEqual({ ok: false, errors: { giza: "negative", cairo: "fee", luxor: "fee" } });
  });
  it("keeps at least one governorate open", () => {
    expect(checkShipping([{ code: "giza", fee: "60", active: false }])).toEqual({ ok: false, errors: { _all: "noDelivery" } });
  });
});

describe("payment settings (J-22)", () => {
  it("needs at least one payment method on", () => {
    expect(checkPayments({ codEnabled: false, codLimit: "10000", cardEnabled: false })).toEqual({ ok: false, errors: { methods: "methods" } });
    expect(checkPayments({ codEnabled: false, codLimit: "10000", cardEnabled: true })).toEqual({ ok: true, value: { codEnabled: false, codLimit: 1_000_000, cardEnabled: true } });
  });
  it("needs a cash limit above 0", () => {
    expect(checkPayments({ codEnabled: true, codLimit: "0", cardEnabled: true })).toMatchObject({ errors: { codLimit: "codLimit" } });
    expect(checkPayments({ codEnabled: true, codLimit: "-1", cardEnabled: true })).toMatchObject({ errors: { codLimit: "negative" } });
  });
});

describe("store info (J-22)", () => {
  const blank: StoreInfoInput = { phone: "", email: "", addressEn: "", addressAr: "", instagram: "", facebook: "", tiktok: "", returnWindowDays: "14" };
  it("allows empty contact fields", () => {
    expect(checkStoreInfo(blank)).toEqual({ ok: true, value: { phone: null, email: null, addressEn: null, addressAr: null, social: {}, returnWindowDays: 14 } });
  });
  it("cleans the phone and email, and keeps filled social links", () => {
    const r = checkStoreInfo({ ...blank, phone: "010 1234 5678", email: "Hello@DailyWear.com", instagram: "https://www.instagram.com/dailywear", returnWindowDays: "٣٠" });
    expect(r).toMatchObject({ ok: true, value: { phone: "01012345678", email: "hello@dailywear.com", social: { instagram: "https://www.instagram.com/dailywear" }, returnWindowDays: 30 } });
  });
  it("rejects a wrong phone, email, link or return window", () => {
    const r = checkStoreInfo({ ...blank, phone: "call me", email: "nope", facebook: "https://example.com/x", tiktok: "tiktok.com/@x", returnWindowDays: "0" });
    expect(r).toEqual({ ok: false, errors: { phone: "phone", email: "email", facebook: "link", tiktok: "link", returnWindowDays: "days" } });
  });
});
