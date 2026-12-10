import { defineConfig, devices } from "@playwright/test";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";
const baseURL = `http://localhost:4183${basePath}/`;

export default defineConfig({
  testDir: "./tests",
  testMatch: "component-foundation.spec.ts",
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  outputDir: "test-results/foundation",
  use: {
    baseURL,
    timezoneId: "UTC",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npm run dev -- --port 4183",
    url: `${baseURL}dev/ui/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      NEXT_PUBLIC_BASE_PATH: basePath,
    },
  },
});
