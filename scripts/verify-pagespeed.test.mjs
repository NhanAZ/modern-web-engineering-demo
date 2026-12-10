import test from "node:test";
import assert from "node:assert/strict";
import { buildRequests, meetsTargets, renderSummary, summarizePsiResult } from "./verify-pagespeed.mjs";

test("PageSpeed matrix covers product routes on mobile and desktop with base path", () => {
  const requests = buildRequests("https://example.test/demo/");
  assert.equal(requests.length, 16);
  assert.equal(requests[0].url, "https://example.test/demo/");
  assert.equal(requests[1].strategy, "desktop");
  assert.ok(requests.some(({ path, strategy }) => path === "/vi/projects/" && strategy === "mobile"));
  assert.ok(requests.some(({ path, strategy }) => path === "/en-gb/settings/" && strategy === "desktop"));
});

test("PSI acceptance preserves the performance floor and 100-point category targets", () => {
  assert.equal(meetsTargets({ performance: 95, accessibility: 100, "best-practices": 100, seo: 100 }), true);
  assert.equal(meetsTargets({ performance: 94, accessibility: 100, "best-practices": 100, seo: 100 }), false);
  assert.equal(meetsTargets({ performance: 100, accessibility: 99, "best-practices": 100, seo: 100 }), false);
});

test("PSI parsing keeps lab metrics separate from field availability", () => {
  const result = summarizePsiResult({
    lighthouseResult: {
      lighthouseVersion: "13.8.0",
      categories: {
        performance: { score: 0.98 },
        accessibility: { score: 1 },
        "best-practices": { score: 1 },
        seo: { score: 1 },
      },
      audits: {
        "first-contentful-paint": { displayValue: "0.8 s" },
        "largest-contentful-paint": { displayValue: "1.4 s" },
        "cumulative-layout-shift": { displayValue: "0" },
        "total-blocking-time": { displayValue: "20 ms" },
        "speed-index": { displayValue: "1.1 s" },
      },
    },
    loadingExperience: { metrics: { LARGEST_CONTENTFUL_PAINT_MS: { category: "FAST" } } },
  }, { label: "home", path: "/", strategy: "mobile", url: "https://example.test/" });

  assert.equal(result.status, "PASS");
  assert.equal(result.lighthouseVersion, "13.8.0");
  assert.equal(result.scores.performance, 98);
  assert.equal(result.lab.lcp, "1.4 s");
  assert.equal(result.lab.inp, "unavailable");
  assert.equal(result.fieldData.metrics.LARGEST_CONTENTFUL_PAINT_MS.category, "FAST");
  assert.equal(result.fieldData.metrics.LARGEST_CONTENTFUL_PAINT_MS.status, "PASS");
  assert.match(renderSummary([result]), /PSI lab metrics and CrUX field values are reported separately/);
});

test("PSI field Core Web Vitals enforce p75 thresholds when CrUX data is available", () => {
  const base = {
    lighthouseResult: {
      lighthouseVersion: "13.8.0",
      categories: {
        performance: { score: 1 },
        accessibility: { score: 1 },
        "best-practices": { score: 1 },
        seo: { score: 1 },
      },
      audits: {},
    },
    loadingExperience: { metrics: {
      LARGEST_CONTENTFUL_PAINT_MS: { category: "FAST", percentile: 2400 },
      INTERACTION_TO_NEXT_PAINT: { category: "FAST", percentile: 180 },
      CUMULATIVE_LAYOUT_SHIFT_SCORE: { category: "FAST", percentile: 80 },
    } },
  };
  const request = { label: "home", path: "/", strategy: "mobile", url: "https://example.test/" };
  assert.equal(summarizePsiResult(base, request).status, "PASS");

  const slowField = structuredClone(base);
  slowField.loadingExperience.metrics.INTERACTION_TO_NEXT_PAINT = { category: "SLOW", percentile: 450 };
  const result = summarizePsiResult(slowField, request);
  assert.equal(result.status, "FAIL");
  assert.equal(result.fieldData.metrics.INTERACTION_TO_NEXT_PAINT.status, "FAIL");
});
