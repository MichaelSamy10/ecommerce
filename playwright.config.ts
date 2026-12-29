import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// Smoke tests, one file per journey. Runs against a production build: `npm run test:e2e`.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/en`,
    reuseExistingServer: !process.env.CI,
    // Tests place real orders: keep their emails from going out through Resend.
    env: { RESEND_API_KEY: "" },
    timeout: 60_000,
  },
});
