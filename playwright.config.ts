import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const FAKE_PAYMOB = 3199;

// Smoke tests, one file per journey. Runs against a production build: `npm run test:e2e`.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  // A busy computer can be slow to draw a page.
  expect: { timeout: 10_000 },
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      // A stand-in for Paymob (J-07): card tests never reach the real gateway.
      command: "node e2e/fake-paymob.mjs",
      url: `http://localhost:${FAKE_PAYMOB}/health`,
      reuseExistingServer: !process.env.CI,
      env: { FAKE_PAYMOB_PORT: String(FAKE_PAYMOB) },
    },
    {
      command: `npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}/en`,
      reuseExistingServer: !process.env.CI,
      env: {
        // Tests place real orders: keep their emails from going out through Resend.
        RESEND_API_KEY: "",
        // Encrypts refund accounts in tests only.
        DATA_KEY: Buffer.alloc(32, "test").toString("base64"),
        // Card payments go to the fake Paymob above, with its test keys (never real ones).
        PAYMOB_API_URL: `http://localhost:${FAKE_PAYMOB}`,
        PAYMOB_CHECKOUT_URL: `http://localhost:${FAKE_PAYMOB}`,
        PAYMOB_SECRET_KEY: "test-secret-key",
        PAYMOB_PUBLIC_KEY: "egy_pk_test",
        PAYMOB_HMAC_SECRET: "test-hmac-secret",
        PAYMOB_CARD_INTEGRATION_ID: "4097558",
      },
      timeout: 60_000,
    },
  ],
});
