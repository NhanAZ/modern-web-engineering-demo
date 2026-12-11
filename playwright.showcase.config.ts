import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4184";

export default defineConfig({
  testDir: "./tests",
  testMatch: [
    "avatar-variants.spec.ts",
    "switch-anatomy.spec.ts",
    "toast-surface-integrity.spec.ts",
  ],
  grep: /Avatar variants and image fallback states|small disabled Switch|Sonner state icons|persistent Sonner notifications|transient Sonner notifications remain swipe-dismissible|Vietnamese long toasts and duplicate stacks/,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  outputDir: "test-results/showcase",
  use: {
    baseURL,
    timezoneId: "UTC",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 4184",
    url: `${baseURL}/dev/ui/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: { NEXT_PUBLIC_BASE_PATH: "" },
  },
});
