import { describe, expect, it } from "vitest";
import { getCallbackString, postCallbackString, sign, verify } from "./paymob-hmac";

// The sample transaction from Paymob's "HMAC Transaction Callback" page, and the string it signs.
const obj = {
  amount_cents: 100000,
  created_at: "2024-06-13T11:33:44.592345",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 192036465,
  integration_id: 4097558,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 217503754, merchant_order_id: null },
  owner: 302852,
  pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
  success: true,
  data: { message: "Approved" },
};
const official =
  "1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue";

describe("Paymob callback signature", () => {
  it("joins the server callback's fields in Paymob's order", () => {
    expect(postCallbackString(obj)).toBe(official);
  });

  it("reads the same fields from the shopper's redirect", () => {
    const q = new URLSearchParams({
      amount_cents: "100000",
      created_at: "2024-06-13T11:33:44.592345",
      currency: "EGP",
      error_occured: "false",
      has_parent_transaction: "false",
      id: "192036465",
      integration_id: "4097558",
      is_3d_secure: "true",
      is_auth: "false",
      is_capture: "false",
      is_refunded: "false",
      is_standalone_payment: "true",
      is_voided: "false",
      order: "217503754",
      owner: "302852",
      pending: "false",
      "source_data.pan": "2346",
      "source_data.sub_type": "MasterCard",
      "source_data.type": "card",
      success: "true",
    });
    expect(getCallbackString(q)).toBe(official);
  });

  it("accepts a matching signature and rejects a changed or missing one", () => {
    const hmac = sign(official, "test-secret");
    expect(verify(official, hmac, "test-secret")).toBe(true);
    expect(verify(official, hmac.toUpperCase(), "test-secret")).toBe(true);
    expect(verify(official.replace("true", "fals"), hmac, "test-secret")).toBe(false);
    expect(verify(official, hmac, "other-secret")).toBe(false);
    expect(verify(official, null, "test-secret")).toBe(false);
    expect(verify(official, "abc", "test-secret")).toBe(false);
    expect(verify(official, hmac, "")).toBe(false);
  });
});
