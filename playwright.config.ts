import { defineConfig, devices } from "@playwright/test";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:4173${basePath}/`;

export default defineConfig({
  testDir: "./tests",
  testIgnore: ["tests/component-foundation.spec.ts"],
  snapshotPathTemplate: "{testDir}/{testFileName}-snapshots/{arg}-{projectName}{ext}",
  projects: [{ name: "chromium" }],
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  outputDir: "test-results",
  use: {
    baseURL,
    timezoneId: "UTC",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: "npm run preview",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
});
