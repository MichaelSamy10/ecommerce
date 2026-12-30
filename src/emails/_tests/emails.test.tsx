import { describe, expect, it } from "vitest";
import { renderEmail } from "../_parts/render";
import { emailImageUrl } from "@/lib/email-images";
import OrderConfirmation from "../order-confirmation";
import OrderConfirmationArabic from "../order-confirmation-ar";
import StoreOrderAlert from "../store-order-alert";
import OrderUpdate, { type OrderNews } from "../order-update";
import PasswordReset from "../password-reset";
import Welcome from "../welcome";
import WelcomeArabic from "../welcome-ar";

// The emails render with their preview data (the same data `npm run email:dev` shows).

describe("order confirmation email", () => {
  it("lists the order in English, with the button to the order page", async () => {
    const { html } = await renderEmail(<OrderConfirmation {...OrderConfirmation.PreviewProps} />);
    expect(html).toContain('lang="en"');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("Thank you, we’ve got your order");
    expect(html).toContain("#<!-- -->100031");
    expect(html).toContain("Wide-sleeve linen dress");
    expect(html).toContain("Beige · Size M · Qty 1");
    expect(html).toContain("2,010 EGP");
    expect(html).toContain("/images/email/products/linen-dress-beige.png");
    expect(html).toContain('href="http://localhost:3001/en/checkout/confirmation?order=preview"');
  });

  it("reads RTL in Arabic, with numbers kept LTR", async () => {
    const { html } = await renderEmail(<OrderConfirmationArabic {...OrderConfirmationArabic.PreviewProps} />);
    expect(html).toContain('lang="ar"');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("شكرًا لك، وصلنا طلبك");
    expect(html).toContain("2,010 ج.م");
    expect(html).toContain("\u206601012345678\u2069");
    expect(html).toContain("text-align:right");
  });

  it("has a plain-text version", async () => {
    const { text } = await renderEmail(<OrderConfirmation {...OrderConfirmation.PreviewProps} />);
    expect(text).toContain("Thank you, we’ve got your order");
    expect(text).toContain("Wide-sleeve linen dress");
    expect(text).toContain("12 Tahrir St, Building 4, Floor 3");
    expect(text).not.toContain("<");
    expect(text).not.toContain(".png");
  });

  it("escapes what the shopper typed", async () => {
    const { html } = await renderEmail(<OrderConfirmation {...OrderConfirmation.PreviewProps} name={'<img src=x onerror="alert(1)">'} />);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });
});

describe("store order alert", () => {
  it("is in English with the customer, SKUs and the total to collect", async () => {
    const { html } = await renderEmail(<StoreOrderAlert {...StoreOrderAlert.PreviewProps} />);
    expect(html).toContain("New order #100031");
    expect(html).toContain('href="tel:01012345678"');
    expect(html).toContain("SKU DW-LD-BEI-M");
    expect(html).toContain("Total to collect");
    expect(html).toContain("Placed 29 Dec 2026, 12:15");
  });
});

describe("card orders (J-07)", () => {
  it("say the order is paid, with nothing to pay on delivery", async () => {
    const { html } = await renderEmail(<OrderConfirmation {...OrderConfirmation.PreviewProps} paymentMethod="card" />);
    expect(html).toContain("Paid by card.");
    expect(html).toContain("You’ve paid 2,010 EGP by card, so there’s nothing to pay on delivery.");
    expect(html).not.toContain("Cash on delivery");
    expect(html).not.toContain("in cash");

    const ar = await renderEmail(<OrderConfirmationArabic {...OrderConfirmationArabic.PreviewProps} paymentMethod="card" />);
    expect(ar.html).toContain("تم الدفع بالبطاقة.");
  });

  it("tell the store there is nothing to collect", async () => {
    const { html } = await renderEmail(<StoreOrderAlert {...StoreOrderAlert.PreviewProps} paymentMethod="card" />);
    expect(html).toContain("Total paid by card");
    expect(html).not.toContain("Total to collect");
  });
});

describe("emailImageUrl", () => {
  it("points SVG product images to their PNG copies, as full addresses", () => {
    expect(emailImageUrl("/images/products/kids-tee-yellow.svg", "https://dailywear.example")).toBe(
      "https://dailywear.example/images/email/products/kids-tee-yellow.png",
    );
  });
  it("keeps other images as they are", () => {
    expect(emailImageUrl("/uploads/dress.jpg", new URL("https://dailywear.example"))).toBe("https://dailywear.example/uploads/dress.jpg");
  });
});

describe("password reset email (J-10)", () => {
  it("has the link and how long it works, in both languages", async () => {
    const { html, text } = await renderEmail(<PasswordReset {...PasswordReset.PreviewProps} />);
    expect(html).toContain('href="http://localhost:3001/en/reset-password?token=preview"');
    expect(text).toContain("The link works once, for 1 hour.");
    const ar = await renderEmail(<PasswordReset {...PasswordReset.PreviewProps} locale="ar" />);
    expect(ar.html).toContain('dir="rtl"');
    expect(ar.html).toContain("اختر كلمة مرور جديدة");
  });
});

describe("order update emails", () => {
  it("say an order is cancelled, and what happens to card money", async () => {
    const { html, text } = await renderEmail(<OrderUpdate {...OrderUpdate.PreviewProps} />);
    expect(html).toContain("Your order is cancelled");
    expect(html).toContain('href="http://localhost:3001/en/order?key=preview"');
    expect(text).toContain("We’ve refunded 2,010 EGP to your card.");
    const cod = await renderEmail(<OrderUpdate {...OrderUpdate.PreviewProps} news={{ kind: "cancelled" }} />);
    expect(cod.text).not.toContain("refund");
    const ar = await renderEmail(<OrderUpdate {...OrderUpdate.PreviewProps} locale="ar" news={{ kind: "cancelled", refund: { amount: 201000, done: false } }} />);
    expect(ar.html).toContain('dir="rtl"');
    expect(ar.html).toContain("سنعيد 2,010 ج.م إلى بطاقتك");
  });
});

describe("order steps by email (J-20)", () => {
  const render = async (news: OrderNews, locale: "ar" | "en" = "en") => (await renderEmail(<OrderUpdate {...OrderUpdate.PreviewProps} locale={locale} news={news} />)).text;
  it("say it is confirmed, on its way with its tracking number, and delivered", async () => {
    expect(await render({ kind: "confirmed" })).toContain("Order #100245 is confirmed");
    expect(await render({ kind: "shipped", tracking: "TRK-9" })).toContain("Tracking number: \u2066TRK-9\u2069");
    const delivered = await render({ kind: "delivered", returnUntil: new Date("2027-01-12T10:00:00Z") });
    expect(delivered).toContain("until 12 Jan 2027");
    expect(await render({ kind: "delivered", returnUntil: null })).not.toContain("until");
    expect(await render({ kind: "refunded", amount: 201000, to: "card" })).toContain("We’ve refunded 2,010 EGP to your card.");
    expect(await render({ kind: "shipped", tracking: "TRK-9" }, "ar")).toContain("رقم تتبع الشحنة: \u2066TRK-9\u2069");
  });
});

describe("return emails (J-21)", () => {
  const render = async (news: OrderNews, locale: "ar" | "en" = "en") => (await renderEmail(<OrderUpdate {...OrderUpdate.PreviewProps} locale={locale} news={news} />)).text;
  it("say a return is approved or turned down, with the store's note", async () => {
    const approved = await render({ kind: "return_approved", note: "The courier comes on Sunday" });
    expect(approved).toContain("We’ve approved your return for order #100245");
    expect(approved).toContain("Note from the store: The courier comes on Sunday");
    expect(await render({ kind: "return_approved", note: "" })).not.toContain("Note from the store");
    expect(await render({ kind: "return_rejected", note: "The tags were removed" })).toContain("Note from the store: The tags were removed");
    expect(await render({ kind: "return_rejected", note: "x" }, "ar")).toContain("لم نتمكن من قبول طلب إرجاع الطلب رقم 100245");
  });
  it("say where a refund went: card, bank account or wallet", async () => {
    expect(await render({ kind: "refunded", amount: 85000, to: "bank" })).toContain("We’ve sent 850 EGP to your bank account.");
    expect(await render({ kind: "refunded", amount: 85000, to: "wallet" })).toContain("We’ve sent 850 EGP to your mobile wallet.");
    expect(await render({ kind: "refunded", amount: 85000, to: "wallet" }, "ar")).toContain("محفظتك الإلكترونية");
  });
});

describe("welcome email (J-08)", () => {
  it("greets the customer in English, with a link to the store and a plain-text version", async () => {
    const { html, text } = await renderEmail(<Welcome {...Welcome.PreviewProps} />);
    expect(html).toContain("Welcome to Daily Wear");
    expect(html).toContain("mariam@example.com");
    expect(html).toContain('href="http://localhost:3001/en"');
    expect(text).toContain("Your account is ready.");
  });

  it("reads RTL in Arabic, with the email kept LTR", async () => {
    const { html } = await renderEmail(<WelcomeArabic {...WelcomeArabic.PreviewProps} />);
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("أهلًا بك في Daily Wear");
    expect(html).toContain("\u2066mariam@example.com\u2069");
  });
});
