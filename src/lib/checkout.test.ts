import { describe, expect, it } from "vitest";
import { checkDelivery, normaliseMobile } from "./checkout";

const valid = {
  name: "Mariam Ahmed",
  mobile: "01012345678",
  email: "Mariam@Example.com",
  governorate: "giza",
  city: "Dokki",
  street: "12 Tahrir St",
  building: "4",
  floor: "3",
  apartment: "",
  notes: "",
};

describe("normaliseMobile", () => {
  it("accepts Arabic-Indic digits and spaces", () => {
    expect(normaliseMobile("٠١٠ ١٢٣٤ ٥٦٧٨")).toBe("01012345678");
    expect(normaliseMobile("010-1234-5678")).toBe("01012345678");
  });
});

describe("checkDelivery (FR-012)", () => {
  it("accepts valid details and tidies them", () => {
    const r = checkDelivery({ ...valid, name: "  Mariam Ahmed " });
    expect(r.ok && r.value).toMatchObject({ name: "Mariam Ahmed", email: "mariam@example.com", mobile: "01012345678" });
  });

  it("rejects a mobile that isn't 11 digits starting with 01", () => {
    for (const mobile of ["12345", "02012345678", "0101234567", "010123456789"]) {
      const r = checkDelivery({ ...valid, mobile });
      expect(!r.ok && r.errors.mobile).toBe("mobile");
    }
  });

  it("flags every missing required field; floor, apartment and notes are optional", () => {
    const r = checkDelivery({ ...valid, name: "", email: "", city: " ", street: "", building: "", floor: "" });
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["building", "city", "email", "name", "street"]);
    expect(!r.ok && r.errors.name).toBe("required");
  });

  it("rejects a bad email", () => {
    const r = checkDelivery({ ...valid, email: "mariam@" });
    expect(!r.ok && r.errors.email).toBe("email");
  });
});
