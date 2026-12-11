import { defineConfig, devices } from "@playwright/test";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:4173${basePath}/`;

export default defineConfig({
  testDir: "./tests",
  testMatch: ["scroll-lock-viewport-stability.spec.ts", "scrollbar-gutter-clearance.spec.ts", "dialog-scroll-focus-clearance.spec.ts"],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  outputDir: "test-results/scroll-lock",
  projects: [
    {
      name: "chromium-platform-scrollbars",
      use: { ...devices["Desktop Chrome"], browserName: "chromium" },
    },
    {
      name: "chromium-classic-scrollbars",
      use: {
        ...devices["Desktop Chrome"],
        browserName: "chromium",
        launchOptions: { headless: false, args: ["--disable-features=OverlayScrollbar"] },
      },
    },
    {
      name: "chromium-overlay-scrollbars",
      use: {
        ...devices["Desktop Chrome"],
        browserName: "chromium",
        launchOptions: { args: ["--enable-features=OverlayScrollbar"] },
      },
    },
    {
      name: "chromium-overlay-scrollbars-headed",
      grep: /ordinary DropdownMenus preserve native scrollbar|non-modal DropdownMenu inside the mobile Sidebar|nested Select and non-modal Popover preserve a parent Dialog lock/,
      use: {
        ...devices["Desktop Chrome"],
        browserName: "chromium",
        launchOptions: { headless: false, args: ["--enable-features=OverlayScrollbar"] },
      },
    },
  ],
  use: {
    baseURL,
    timezoneId: "UTC",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
      command: "npm run preview",
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 15_000,
    },
});
