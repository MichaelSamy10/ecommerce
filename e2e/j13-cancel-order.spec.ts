import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, removeOrder, sql, statusOf, stockOf, toast, type TestOrder } from "./helpers";

// J-13 Cancel an order (FR-023; S-20). Card refunds go to the fake Paymob.

const orders: TestOrder[] = [];
const make = async (o: Parameters<typeof newOrder>[0] = {}) => {
  const order = await newOrder(o);
  orders.push(order);
  return order;
};
test.afterEach(async () => {
  while (orders.length) await removeOrder(orders.pop()!);
});

async function cancel(page: Page, order: TestOrder) {
  await page.goto(`/en/order?key=${order.token}`);
  await button(page, "Cancel order").click();
  await input(page, "Why are you cancelling?").selectOption({ label: "I changed my mind" });
  await button(page, "Cancel this order").click();
}
const paymentOf = async (order: TestOrder) => (await sql("SELECT payment_status, cancel_reason FROM orders WHERE id = $1", [order.id]))[0];
const askedBack = async (order: TestOrder) => (await fetch(`http://localhost:3199/test/refunds?id=${encodeURIComponent(order.gatewayRef)}`)).json();

test("a guest cancels a placed order: a reason is needed, and its units are for sale again", async ({ page }) => {
  // Its own product, so other tests can't move the numbers.
  const order = await make({ slug: "printed-cotton-dress", size: "S", quantity: 2 });
  const before = await stockOf(order.variantId);
  await page.goto(`/en/order?key=${order.token}`);
  await button(page, "Cancel order").click();
  await button(page, "Cancel this order").click();
  await expect(page.getByText("Fill in this field")).toBeVisible();
  expect(await statusOf(order)).toBe("placed");

  await input(page, "Why are you cancelling?").selectOption({ label: "Delivery takes too long" });
  await button(page, "Cancel this order").click();
  await expect(toast(page)).toHaveText("Your order is cancelled");
  await expect(page.getByRole("region", { name: "Order status" })).toContainText("Cancelled");
  await expect(button(page, "Cancel order")).toHaveCount(0);
  expect(await statusOf(order)).toBe("cancelled");
  expect((await paymentOf(order)).cancel_reason).toBe("too_slow");
  expect(await stockOf(order.variantId)).toEqual({ onHand: before.onHand, reserved: before.reserved - 2 });
});

test("a confirmed card order is refunded in full, once", async ({ page }) => {
  const order = await make({ status: "confirmed", payment: "card" });
  await cancel(page, order);
  await expect(page.getByText(/We’ve refunded .* to your card/)).toBeVisible();
  expect((await paymentOf(order)).payment_status).toBe("refunded");
  expect(await askedBack(order)).toEqual([order.total]);
});

for (const gatewayRef of ["refuse-once-", "down-"]) {
  test(`the order is still cancelled when the refund does not go through (${gatewayRef})`, async ({ page }) => {
    const order = await make({ payment: "card", gatewayRef });
    await cancel(page, order);
    await expect(page.getByText("We’ll refund your card payment.")).toBeVisible();
    expect(await statusOf(order)).toBe("cancelled");
    expect((await paymentOf(order)).payment_status).toBe("paid");
    const [refund] = await sql("SELECT status FROM payments WHERE order_id = $1 AND type = 'refund'", [order.id]);
    expect(refund.status).toBe(gatewayRef === "down-" ? "pending" : "failed");
  });
}

test("a shipped order can't be cancelled, also from a page opened before it shipped", async ({ page }) => {
  const shipped = await make({ status: "shipped" });
  await page.goto(`/en/order?key=${shipped.token}`);
  await expect(page.getByText("You can refuse the delivery")).toBeVisible();
  await expect(button(page, "Cancel order")).toHaveCount(0);

  const order = await make({ status: "confirmed" });
  await page.goto(`/en/order?key=${order.token}`);
  await button(page, "Cancel order").click();
  await sql("UPDATE variants SET stock_reserved = stock_reserved - 1, stock_on_hand = stock_on_hand - 1 WHERE id = $1", [order.variantId]);
  await sql("UPDATE orders SET status = 'shipped' WHERE id = $1", [order.id]);
  await input(page, "Why are you cancelling?").selectOption({ label: "Another reason" });
  await button(page, "Cancel this order").click();
  await expect(toast(page)).toHaveText("This order can’t be cancelled any more");
  expect(await statusOf(order)).toBe("shipped");
});
