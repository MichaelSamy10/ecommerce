import { expect, test, type Page } from "@playwright/test";
import { button, input, newOrder, newUser, removeOrder, removeUser, signIn, type TestOrder, type TestUser } from "./helpers";

// J-12 Track an order (FR-022; S-12, S-19, S-20). Orders are made in the database.

const orders: TestOrder[] = [];
const users: TestUser[] = [];
const make = async (o: Parameters<typeof newOrder>[0] = {}) => {
  const order = await newOrder(o);
  orders.push(order);
  return order;
};
test.afterEach(async () => {
  while (orders.length) await removeOrder(orders.pop()!);
  while (users.length) await removeUser(users.pop()!);
});

async function find(page: Page, number: string | number, mobile: string) {
  await input(page, "Order number").fill(String(number));
  await input(page, "Mobile number").fill(mobile);
  await button(page, "Find order").click();
}

test("a guest finds a shipped order from the footer, with its steps and tracking number", async ({ page }) => {
  const order = await make({ status: "shipped" });
  await page.goto("/en");
  await page.getByRole("contentinfo").getByRole("link", { name: "Track your order" }).click();
  await button(page, "Find order").click();
  await expect(page.getByText("Fill in this field")).toHaveCount(2);
  await find(page, `#${order.number}`, order.mobile);

  await expect(page.getByRole("heading", { level: 1, name: `Order #${order.number}` })).toBeVisible();
  await expect(page.locator('[aria-current="step"]').filter({ visible: true })).toContainText("Shipped");
  await expect(page.getByTestId("tracking-number")).toHaveText("TRK-1");
  await expect(page.getByRole("main")).toContainText("5 Nile St");
  await expect(page.getByRole("main")).toContainText("Cash on delivery");
});

test("a wrong mobile finds nothing, and tries are paused after 5", async ({ page }) => {
  const order = await make();
  await page.goto("/en/track");
  for (let i = 0; i < 5; i++) {
    await find(page, order.number, `0155555${String(order.number + i).slice(-4)}`);
    await expect(button(page, "Find order")).toBeEnabled();
    await expect(page.getByText("We couldn’t find an order with these details")).toBeVisible();
  }
  await find(page, order.number, order.mobile);
  await expect(page.getByText(/Too many tries/)).toBeVisible();
  await expect(page).toHaveURL(/\/en\/track$/);
});

test("a customer sees their orders with status, and opens one", async ({ page }) => {
  const user = await newUser("j12");
  users.push(user);
  await signIn(page, user.email, "/account/orders");
  await expect(page.getByText("No orders yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Start shopping" })).toBeVisible();

  const placed = await make({ user, quantity: 2 });
  const delivered = await make({ user, status: "delivered" });
  await make(); // someone else's
  await page.reload();
  const list = page.getByRole("list", { name: "Orders" }).getByRole("listitem");
  await expect(list).toHaveCount(2);
  await expect(list.first()).toContainText(`#${delivered.number}`);
  await expect(list.first()).toContainText("Delivered");
  await expect(list.last()).toContainText("2 items");
  await list.last().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: `Order #${placed.number}` })).toBeVisible();
});

test("an unknown link shows no order", async ({ page }) => {
  await page.goto(`/en/order?key=${"x".repeat(32)}`);
  await expect(page.getByRole("heading", { name: "We couldn’t find this order" })).toBeVisible();
});

test("the order page reads right to left in Arabic", async ({ page }) => {
  const order = await make({ status: "delivered" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/ar/order?key=${order.token}`);
  await expect(page.locator('[aria-current="step"]')).toContainText("تم التوصيل");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
