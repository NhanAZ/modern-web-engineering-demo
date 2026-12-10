import { appendFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import routes from "../performance-routes.json" with { type: "json" };

const categories = ["performance", "accessibility", "best-practices", "seo"];
const defaultBaseUrl = "https://nhanaz.github.io/modern-web-engineering-demo";
const fieldMetricTargets = {
  LARGEST_CONTENTFUL_PAINT_MS: 2500,
  INTERACTION_TO_NEXT_PAINT: 200,
  CUMULATIVE_LAYOUT_SHIFT_SCORE: 100,
};

export function buildRequests(baseUrl = defaultBaseUrl) {
  return routes.flatMap(({ label, path }) =>
    ["mobile", "desktop"].map((strategy) => ({
      label,
      path,
      strategy,
      url: new URL(path.replace(/^\//, ""), `${baseUrl.replace(/\/$/, "")}/`).toString(),
    })),
  );
}

export function summarizePsiResult(payload, request) {
  const lighthouse = payload?.lighthouseResult;
  if (!lighthouse?.categories || !lighthouse?.audits) {
    throw new Error("PageSpeed response did not contain a Lighthouse result.");
  }

  const scores = Object.fromEntries(
    categories.map((category) => {
      const score = lighthouse.categories[category]?.score;
      return [category, Number.isFinite(score) ? Math.round(score * 100) : null];
    }),
  );
  const audits = lighthouse.audits;
  const rawFieldMetrics = payload.loadingExperience?.metrics || null;
  const fieldData = rawFieldMetrics
    ? Object.fromEntries(Object.entries(fieldMetricTargets).map(([id, target]) => {
        const metric = rawFieldMetrics[id];
        const percentile = Number.isFinite(metric?.percentile) ? metric.percentile : null;
        const category = metric?.category || "unavailable";
        const available = category !== "unavailable" || percentile !== null;
        const status = !available
          ? "NOT VERIFIED"
          : category === "SLOW" || category === "AVERAGE" || (percentile !== null && percentile > target)
            ? "FAIL"
            : "PASS";
        return [id, { category, percentile, target, status }];
      }))
    : null;
  const fieldStatus = fieldData && Object.values(fieldData).some((metric) => metric.status === "FAIL") ? "FAIL" : "PASS";
  const scoresPass = meetsTargets(scores);

  return {
    ...request,
    status: scoresPass && fieldStatus === "PASS" ? "PASS" : "FAIL",
    lighthouseVersion: lighthouse.lighthouseVersion || "unknown",
    scores,
    lab: {
      fcp: audits["first-contentful-paint"]?.displayValue || "unavailable",
      lcp: audits["largest-contentful-paint"]?.displayValue || "unavailable",
      cls: audits["cumulative-layout-shift"]?.displayValue || "unavailable",
      inp: audits["interaction-to-next-paint"]?.displayValue || "unavailable",
      tbt: audits["total-blocking-time"]?.displayValue || "unavailable",
      speedIndex: audits["speed-index"]?.displayValue || "unavailable",
    },
    fieldData: fieldData ? { status: fieldStatus, metrics: fieldData } : "unavailable",
    reportUrl: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(request.url)}&form_factor=${request.strategy}`,
  };
}

export function meetsTargets(scores) {
  return (
    Number.isFinite(scores.performance) && scores.performance >= 95 &&
    scores.accessibility === 100 &&
    scores["best-practices"] === 100 &&
    scores.seo === 100
  );
}

export function renderSummary(results, blockingReason = "") {
  const lines = [
    "## PageSpeed Insights post-deployment verification",
    "",
    "Scores are per single PSI response; Lighthouse CI uses three-run medians before deployment. PSI lab metrics and CrUX field values are reported separately. Field p75 guardrails: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (PSI CLS percentiles are scaled by 1,000).",
    "",
    "| Route | Device | Status | Performance | Accessibility | Best Practices | SEO | Lighthouse | LCP | INP lab | CLS | TBT | Field data |",
    "|---|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---|",
  ];

  for (const result of results) {
    const scores = result.scores || {};
    const lab = result.lab || {};
    const field = result.fieldData && typeof result.fieldData === "object"
      ? Object.entries(result.fieldData.metrics).map(([id, metric]) => `${id}:${metric.status}(${metric.percentile ?? metric.category})`).join(", ")
      : result.fieldData || "unavailable";
    lines.push(
      `| ${result.label} (${result.path}) | ${result.strategy} | ${result.status} | ${scores.performance ?? "—"} | ${scores.accessibility ?? "—"} | ${scores["best-practices"] ?? "—"} | ${scores.seo ?? "—"} | ${result.lighthouseVersion || "—"} | ${lab.lcp || "—"} | ${lab.inp || "unavailable"} | ${lab.cls || "—"} | ${lab.tbt || "—"} | ${field} |`,
    );
  }

  if (blockingReason) {
    lines.push("", `**BLOCKED:** ${blockingReason}`);
  }

  return `${lines.join("\n")}\n`;
}

async function writeSummary(markdown) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) await appendFile(summaryPath, `${markdown}\n`, "utf8");
  else process.stdout.write(`${markdown}\n`);
}

async function requestPsi(request, apiKey) {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", request.url);
  endpoint.searchParams.set("strategy", request.strategy);
  for (const category of categories) endpoint.searchParams.append("category", category);
  endpoint.searchParams.set("key", apiKey);

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) {
    const body = await response.text();
    const error = new Error(`PSI returned HTTP ${response.status} for ${request.url} (${request.strategy}).`);
    error.status = response.status;
    error.responseBody = body.slice(0, 500);
    throw error;
  }
  return response.json();
}

async function main() {
  const apiKey = process.env.PAGESPEED_INSIGHTS_API_KEY;
  const requests = buildRequests(process.env.PAGESPEED_BASE_URL || defaultBaseUrl);
  const results = [];

  if (!apiKey) {
    const reason = "PAGESPEED_INSIGHTS_API_KEY is not configured. No API requests were sent.";
    await writeSummary(renderSummary(requests.map((request) => ({ ...request, status: "BLOCKED" })), reason));
    console.error(`::error::PageSpeed verification BLOCKED: ${reason}`);
    process.exitCode = 1;
    return;
  }

  for (const request of requests) {
    try {
      const result = summarizePsiResult(await requestPsi(request, apiKey), request);
      results.push(result);
      console.log(`${result.status} ${request.strategy} ${request.url}: ${JSON.stringify(result.scores)}; Lighthouse ${result.lighthouseVersion}`);
    } catch (error) {
      const reason = error.status === 429
        ? `${error.message} The PSI quota is exhausted; remaining routes were not queried.`
        : error.message;
      const remaining = requests.slice(results.length).map((pending) => ({ ...pending, status: "BLOCKED" }));
      await writeSummary(renderSummary([...results, ...remaining], reason));
      console.error(`::error::PageSpeed verification BLOCKED: ${reason}`);
      if (error.responseBody) console.error(error.responseBody);
      process.exitCode = 1;
      return;
    }
  }

  const markdown = renderSummary(results);
  await writeSummary(markdown);
  const failures = results.filter((result) => result.status !== "PASS");
  if (failures.length) {
    console.error(`::error::PageSpeed target failures: ${failures.map(({ label, strategy }) => `${label}/${strategy}`).join(", ")}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(async (error) => {
    const reason = error instanceof Error ? error.message : String(error);
    await writeSummary(renderSummary([], reason));
    console.error(`::error::PageSpeed verification BLOCKED: ${reason}`);
    process.exitCode = 1;
  });
}
