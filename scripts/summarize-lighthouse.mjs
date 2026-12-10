import { appendFile, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import routes from "../performance-routes.json" with { type: "json" };

export const categoryIds = ["performance", "accessibility", "best-practices", "seo"];
export const agenticAuditIds = [
  "agent-accessibility-tree",
  "webmcp-form-coverage",
  "webmcp-registered-tools",
  "webmcp-schema-validity",
  "llms-txt",
  "ard-schema",
];

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function normalizedPath(value) {
  const trimmed = value.replace(/\/+$/, "");
  return trimmed || "/";
}

function routeForReport(report, basePath) {
  const pathname = new URL(report.finalDisplayedUrl || report.requestedUrl).pathname;
  const routePath = pathname.startsWith(basePath) ? pathname.slice(basePath.length) || "/" : pathname;
  return routes.find((route) => normalizedPath(route.path) === normalizedPath(routePath));
}

function auditState(report, id) {
  const audit = report.audits?.[id];
  if (!audit) return "MISSING";
  if (audit.notApplicable || audit.scoreDisplayMode === "notApplicable" || audit.score === null) return "N/A";
  return audit.score === 1 ? "PASS" : "FAIL";
}

function categoryMedian(reports, id) {
  const scores = reports.map((report) => report.categories?.[id]?.score);
  return median(scores);
}

function metricMedian(reports, id) {
  return median(reports.map((report) => report.audits?.[id]?.numericValue));
}

function formatMilliseconds(value) {
  return value === null ? "unavailable" : `${(value / 1000).toFixed(2)} s`;
}

export function summarizeReports(reports, strategy, basePath = "/modern-web-engineering-demo") {
  return routes.map((route) => {
    const routeReports = reports.filter((report) => routeForReport(report, basePath)?.label === route.label);
    const versions = [...new Set(routeReports.map((report) => report.lighthouseVersion || "unknown"))];
    const userAgents = [...new Set(routeReports.map((report) => report.userAgent || "unknown"))];
    const deviceMatches = routeReports.every((report) => report.configSettings?.formFactor === strategy);
    const scores = Object.fromEntries(categoryIds.map((id) => {
      const score = categoryMedian(routeReports, id);
      return [id, Number.isFinite(score) ? Math.round(score * 100) : null];
    }));
    const agentic = Object.fromEntries(agenticAuditIds.map((id) => {
      const states = routeReports.map((report) => auditState(report, id));
      const applicable = states.filter((state) => state !== "N/A");
      const passing = applicable.filter((state) => state === "PASS").length;
      return [id, applicable.length === 0
        ? "N/A"
        : passing === applicable.length
          ? `PASS ${applicable.length}/${states.length}`
          : `FAIL ${passing}/${applicable.length}`];
    }));
    const thresholdsPass = scores.performance >= 95 &&
      scores.accessibility === 100 && scores["best-practices"] === 100 && scores.seo === 100;
    const lcp = metricMedian(routeReports, "largest-contentful-paint");
    const cls = metricMedian(routeReports, "cumulative-layout-shift");
    const tbt = metricMedian(routeReports, "total-blocking-time");
    const labMetricsPass = lcp !== null && lcp <= 2500 && cls !== null && cls <= 0.1 && tbt !== null && tbt <= 200;
    const agenticPass = Object.values(agentic).every((state) => state === "N/A" || state.startsWith("PASS"));
    const validRunCount = routeReports.length === 3;
    const status = validRunCount && versions.length === 1 && deviceMatches && thresholdsPass && labMetricsPass && agenticPass ? "PASS" : "FAIL";

    return {
      ...route,
      strategy,
      status,
      runs: routeReports.length,
      lighthouseVersion: versions.join(", ") || "unavailable",
      chromeVersion: userAgents.map((agent) => agent.match(/(?:Chrome|HeadlessChrome)\/(\d+)/)?.[1]).filter(Boolean).join(", ") || "unavailable",
      viewport: routeReports[0]?.configSettings?.screenEmulation
        ? `${routeReports[0].configSettings.screenEmulation.width}×${routeReports[0].configSettings.screenEmulation.height}`
        : strategy === "desktop" ? "desktop preset" : "mobile preset",
      scores,
      metrics: {
        fcp: formatMilliseconds(metricMedian(routeReports, "first-contentful-paint")),
        lcp: formatMilliseconds(lcp),
        cls,
        tbt: formatMilliseconds(tbt),
        inpLab: "unavailable (not a Lighthouse lab metric)",
        fieldData: "unavailable in Lighthouse CI; see PSI/CrUX report",
      },
      agentic,
    };
  });
}

export function renderLighthouseSummary(summaries) {
  const lines = [
    `## Pre-deployment Lighthouse CI (${summaries[0]?.strategy || "unknown"})`,
    "",
    "Three independent Lighthouse runs per route; category scores and lab metrics below are medians. Performance floor: 95; category optimization target: 100. Lab guardrails: LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms. INP is unavailable as a lab metric here. Lab results are not field Core Web Vitals.",
    "",
    "| Route | Runs | Performance | Accessibility | Best Practices | SEO | FCP | LCP | CLS | TBT | Lighthouse / Chrome | Agentic applicable audits | Status |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|---|",
  ];
  for (const item of summaries) {
    const agentic = Object.entries(item.agentic).map(([id, state]) => `${id}: ${state}`).join("; ");
    lines.push(`| ${item.label} (${item.path}) | ${item.runs} | ${item.scores.performance ?? "—"} | ${item.scores.accessibility ?? "—"} | ${item.scores["best-practices"] ?? "—"} | ${item.scores.seo ?? "—"} | ${item.metrics.fcp} | ${item.metrics.lcp} | ${item.metrics.cls ?? "unavailable"} | ${item.metrics.tbt} | ${item.lighthouseVersion} / Chrome ${item.chromeVersion} (${item.viewport}) | ${agentic} | ${item.status} |`);
  }
  lines.push("", "Field data: unavailable from local Lighthouse CI. Post-deployment PageSpeed Insights reports lab and available CrUX field data separately.");
  return `${lines.join("\n")}\n`;
}

async function main() {
  const strategy = process.argv[2];
  if (strategy !== "mobile" && strategy !== "desktop") throw new Error("Usage: node scripts/summarize-lighthouse.mjs <mobile|desktop>");

  const directory = path.resolve(`lighthouse-reports/${strategy}`);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";
  const files = (await readdir(directory)).filter((name) => name.endsWith(".report.json"));
  const reports = await Promise.all(files.map(async (name) => JSON.parse(await readFile(path.join(directory, name), "utf8"))));
  const summary = renderLighthouseSummary(summarizeReports(reports, strategy, basePath));
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`, "utf8");
  if (summarizeReports(reports, strategy, basePath).some((item) => item.status !== "PASS")) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
