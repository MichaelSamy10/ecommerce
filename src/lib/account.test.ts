import { describe, expect, it } from "vitest";
import { afterSignUp, checkNewPassword, checkPasswordChange, checkSignIn, checkSignUp, safeNext, safeAdminNext } from "./account";
import { hashPassword, verifyPassword } from "./password";

const good = { name: "Mariam Ahmed", email: " Mariam@Example.com ", mobile: "٠١٠ ١٢٣٤ ٥٦٧٨", password: "a good one" };

describe("sign-up details (FR-018)", () => {
  it("cleans the email and mobile, and keeps the password as typed", () => {
    const r = checkSignUp({ ...good, password: " spaces kept " });
    expect(r).toEqual({
      ok: true,
      value: { name: "Mariam Ahmed", email: "mariam@example.com", mobile: "01012345678", password: " spaces kept " },
    });
  });

  it("needs a password of 8 or more characters", () => {
    expect(checkSignUp({ ...good, password: "1234567" })).toEqual({ ok: false, errors: { password: "password" } });
    expect(checkSignUp({ ...good, password: "12345678" }).ok).toBe(true);
    expect(checkSignUp({ ...good, password: "x".repeat(129) })).toEqual({ ok: false, errors: { password: "tooLong" } });
  });

  it("names every missing field", () => {
    expect(checkSignUp({ name: "", email: "", mobile: "", password: "" })).toEqual({
      ok: false,
      errors: { name: "required", email: "required", mobile: "required", password: "required" },
    });
  });
});

describe("sign-in details (J-09)", () => {
  it("cleans the email as at sign-up, and says nothing about a short password", () => {
    expect(checkSignIn({ email: " Mariam@Example.com ", password: "abc" })).toEqual({
      ok: true,
      value: { email: "mariam@example.com", password: "abc" },
    });
    expect(checkSignIn({ email: "", password: "" })).toEqual({ ok: false, errors: { email: "required", password: "required" } });
  });
});

describe("a new password (J-10)", () => {
  it("must follow the rule and be typed the same twice", () => {
    expect(checkNewPassword({ password: "a good one", confirm: "a good one" }).ok).toBe(true);
    expect(checkNewPassword({ password: "a good one", confirm: "a good two" })).toEqual({ ok: false, errors: { confirm: "mismatch" } });
    expect(checkNewPassword({ password: "short", confirm: "short" })).toEqual({ ok: false, errors: { password: "password" } });
  });
});

describe("changing the password (J-11)", () => {
  it("needs the current one as well", () => {
    expect(checkPasswordChange({ current: "", password: "a good one", confirm: "a good one" })).toEqual({ ok: false, errors: { current: "required" } });
    expect(checkPasswordChange({ current: "old one", password: "a good one", confirm: "a good one" }).ok).toBe(true);
  });
});

describe("where to go after signing up", () => {
  it("returns to a page of the store, with its query", () => {
    expect(safeNext("/p/linen-dress")).toBe("/p/linen-dress");
    expect(safeNext("/search?q=dress&sort=price-asc")).toBe("/search?q=dress&sort=price-asc");
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/.//evil.example", "/\t/evil.example", "javascript:alert(1)", "/sign-up", "/api/x", "", null, ["/cart"]])(
    "goes home instead of %j",
    (next) => expect(safeNext(next)).toBe("/"),
  );

  it("goes back to the order it started from", () => {
    const token = "a".repeat(32);
    expect(afterSignUp(token, "/cart")).toBe(`/checkout/confirmation?order=${token}`);
    expect(afterSignUp("bad", "/cart")).toBe("/cart");
  });
});

describe("password hashing (NFR-004)", () => {
  it("accepts only the right password, and never stores it", async () => {
    const hash = await hashPassword("a good one");
    expect(hash).toMatch(/^argon2id\$/);
    expect(hash).not.toContain("a good one");
    expect(await verifyPassword("a good one", hash)).toBe(true);
    expect(await verifyPassword("a good two", hash)).toBe(false);
    expect(await verifyPassword("a good one", "broken")).toBe(false);
  });

  it("gives the same password a different hash each time", async () => {
    expect(await hashPassword("a good one")).not.toBe(await hashPassword("a good one"));
  });
});

describe("safeAdminNext (J-17)", () => {
  it("only opens pages of the panel", () => {
    expect(safeAdminNext("/admin/orders?status=placed")).toBe("/admin/orders?status=placed");
    expect(safeAdminNext("/admin")).toBe("/admin");
    for (const next of ["/admin/sign-in", "/administrator", "/cart", "https://evil.example/admin", "//evil.example/admin", undefined]) {
      expect(safeAdminNext(next)).toBe("/admin");
    }
  });
});
