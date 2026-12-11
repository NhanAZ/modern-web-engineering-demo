import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { renderLighthouseSummary, summarizeReports } from "./summarize-lighthouse.mjs";

function report({ path = "/", formFactor = "mobile", performance = 0.98, lcp = 1400, treeScore = 1 } = {}) {
  return {
    finalDisplayedUrl: `http://127.0.0.1:4173/modern-web-engineering-demo${path}`,
    lighthouseVersion: "13.8.0",
    userAgent: "Mozilla/5.0 HeadlessChrome/158.0.0.0",
    configSettings: { formFactor, screenEmulation: { width: 412, height: 823 } },
    categories: {
      performance: { score: performance },
      accessibility: { score: 1 },
      "best-practices": { score: 1 },
      seo: { score: 1 },
    },
    audits: {
      "first-contentful-paint": { numericValue: 800 },
      "largest-contentful-paint": { numericValue: lcp },
      "cumulative-layout-shift": { numericValue: 0 },
      "total-blocking-time": { numericValue: 30 },
      "agent-accessibility-tree": { score: treeScore },
      "webmcp-form-coverage": { score: null, scoreDisplayMode: "notApplicable" },
      "webmcp-registered-tools": { score: null, scoreDisplayMode: "notApplicable" },
      "webmcp-schema-validity": { score: null, scoreDisplayMode: "notApplicable" },
      "llms-txt": { score: null, scoreDisplayMode: "notApplicable" },
      "ard-schema": { score: null, scoreDisplayMode: "notApplicable" },
    },
  };
}

test("Lighthouse report summarizes three-run medians and applicable agentic audits", () => {
  const summaries = summarizeReports([
    report({ path: "/projects/", performance: 0.95, lcp: 1000 }),
    report({ path: "/projects/", performance: 0.99, lcp: 2000 }),
    report({ path: "/projects/", performance: 0.98, lcp: 3000 }),
  ], "mobile");
  const projects = summaries.find(({ label }) => label === "projects-en");
  assert.equal(projects.runs, 3);
  assert.equal(projects.scores.performance, 98);
  assert.equal(projects.metrics.lcp, "2.00 s");
  assert.equal(projects.agentic["agent-accessibility-tree"], "PASS 3/3");
  assert.equal(projects.agentic["webmcp-form-coverage"], "N/A");
  assert.equal(projects.status, "PASS");
  assert.match(renderLighthouseSummary(summaries), /lab results are not field Core Web Vitals/i);
});

test("Lighthouse report fails incomplete or below-floor route evidence", () => {
  const summaries = summarizeReports([
    report({ path: "/tasks/", performance: 0.94, treeScore: 0 }),
    report({ path: "/tasks/", performance: 0.96, treeScore: 1 }),
  ], "mobile");
  const tasks = summaries.find(({ label }) => label === "tasks-en");
  assert.equal(tasks.status, "FAIL");
  assert.equal(tasks.runs, 2);
  assert.equal(tasks.scores.performance, 95);
  assert.equal(tasks.agentic["agent-accessibility-tree"], "FAIL 1/2");
});

test("Lighthouse report matches the static export homepage after its configured base path", () => {
  const summaries = summarizeReports([
    report({ path: "/", performance: 1 }),
    report({ path: "/", performance: 1 }),
    report({ path: "/", performance: 1 }),
  ], "mobile");
  const landing = summaries.find(({ label }) => label === "landing-en");
  assert.equal(landing.runs, 3);
  assert.equal(landing.status, "PASS");
});

test("GitHub Pages performance verification does not require a PSI API key", async () => {
  const workflow = await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
  const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

  assert.match(workflow, /test:lighthouse-contract/);
  assert.match(workflow, /test:lighthouse:mobile/);
  assert.match(workflow, /test:lighthouse:desktop/);
  assert.doesNotMatch(workflow, /PAGESPEED_INSIGHTS_API_KEY|verify-pagespeed|test:pagespeed-contract|^\s+pagespeed:/m);
  assert.equal(packageJson.scripts["verify:pagespeed"], undefined);
  assert.equal(packageJson.scripts["test:pagespeed-contract"], undefined);
});
