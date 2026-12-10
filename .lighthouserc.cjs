// eslint-disable-next-line @typescript-eslint/no-require-imports -- LHCI loads CommonJS config files.
const routes = require("./performance-routes.json");

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";
const origin = process.env.LIGHTHOUSE_ORIGIN || "http://127.0.0.1:4173";
const baseUrl = `${origin}${basePath}`;

module.exports = {
  ci: {
    collect: {
      startServerCommand: "node scripts/serve-lighthouse.mjs",
      startServerReadyPattern: "Static preview listening",
      startServerReadyTimeout: 30_000,
      url: routes.map(({ path }) => `${baseUrl}${path}`),
      numberOfRuns: 3,
      settings: {
        chromeFlags: "--no-sandbox --headless=new",
        onlyCategories: [
          "performance",
          "accessibility",
          "best-practices",
          "seo",
          "agentic-browsing",
        ],
        budgetPath: "./lighthouse-budget.json",
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.95, aggregationMethod: "median" }],
        "categories:accessibility": ["error", { minScore: 1, aggregationMethod: "median" }],
        "categories:best-practices": ["error", { minScore: 1, aggregationMethod: "median" }],
        "categories:seo": ["error", { minScore: 1, aggregationMethod: "median" }],
        "performance-budget": "error",
        "largest-contentful-paint": ["error", { maxNumericValue: 2500, aggregationMethod: "median" }],
        "total-blocking-time": ["error", { maxNumericValue: 200, aggregationMethod: "median" }],
        "agent-accessibility-tree": ["error", { minScore: 1, aggregationMethod: "median" }],
        "webmcp-form-coverage": ["error", { minScore: 1, aggregationMethod: "median" }],
        "webmcp-registered-tools": ["error", { minScore: 1, aggregationMethod: "median" }],
        "webmcp-schema-validity": ["error", { minScore: 1, aggregationMethod: "median" }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.1, aggregationMethod: "median" }],
        "llms-txt": ["error", { minScore: 1, aggregationMethod: "median" }],
        "ard-schema": ["error", { minScore: 1, aggregationMethod: "median" }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: process.env.LHCI_OUTPUT_DIR || ".lighthouseci",
    },
  },
};
