import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.resolve(projectDirectory, process.env.PROFILE_OUTPUT || "test-results/runtime-performance");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:4173${basePath}/`;
const runCount = Number(process.env.PROFILE_RUNS || 5);
const allVariants = [
  { name: "current", override: null },
  { name: "blur-4px-static", override: "blur(4px)", overlayAnimation: "none" },
  { name: "blur-1px-static", override: "blur(1px)", overlayAnimation: "none" },
  { name: "no-blur", override: "none", overlayAnimation: "none" },
];
const allEnvironments = [
  { name: "desktop", width: 1440, height: 960, deviceScaleFactor: 1, cpuRate: 1 },
  { name: "mobile-constrained", width: 390, height: 844, deviceScaleFactor: 2, cpuRate: 4 },
];
const allScenarios = [
  { name: "command-palette", route: "/en-gb/dashboard/", trigger: "Search workspace" },
  { name: "create-task-dialog", route: "/en-gb/dashboard/", trigger: "Create task" },
  { name: "appearance-menu", route: "/en-gb/dashboard/", trigger: "Choose color theme", overlay: '[data-slot="dropdown-menu-content"]' },
  { name: "all-statuses-select", route: "/en-gb/tasks/", trigger: "Filter tasks by status", overlay: '[data-slot="select-content"]' },
  { name: "mobile-navigation-sheet", route: "/en-gb/dashboard/", trigger: "Open navigation", mobileOnly: true, overlay: '[data-slot="sidebar"][data-mobile="true"]' },
];
const selected = (all, envName) => {
  const requested = process.env[envName]?.split(",").map((value) => value.trim()).filter(Boolean);
  if (!requested?.length) return all;
  const unknown = requested.filter((value) => !all.some((item) => item.name === value));
  if (unknown.length) throw new Error(`Unknown ${envName}: ${unknown.join(", ")}`);
  return all.filter((item) => requested.includes(item.name));
};
const variants = selected(allVariants, "PROFILE_VARIANTS");
const environments = selected(allEnvironments, "PROFILE_ENVIRONMENTS");
const scenarios = selected(allScenarios, "PROFILE_SCENARIOS");
const traceVariant = allVariants.find((item) => item.name === (process.env.PROFILE_TRACE_VARIANT || "current"));
if (!traceVariant) throw new Error(`Unknown PROFILE_TRACE_VARIANT: ${process.env.PROFILE_TRACE_VARIANT}`);

await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ headless: true });
const browserVersion = browser.version();
const report = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  browser: `Chromium ${browserVersion}`,
  host: `${process.platform} ${process.arch}`,
  runCount,
  environments,
  methodology: "Production static export; CPU slowdown applied with CDP; frame samples captured without tracing; pointer/keyboard event timestamps start each measured interaction; response-to-open/closed-state and visual-settle latency are reported separately; Chrome traces are captured separately. Mobile is a 390x844, DPR 2 Chromium context with 4x CPU throttling, not a physical handset. Headless traces use Chromium's software renderer in this environment, not a representative hardware GPU.",
  traceInterpretation: "Trace category totals sum nested and potentially overlapping events across threads. Treat them as diagnostic rendering/main-thread evidence, never as elapsed interaction time or exclusive CPU time; inspect the raw trace in Chrome DevTools Performance.",
  results: [],
  traces: [],
};

for (const environment of environments) {
  for (const scenario of scenarios) {
    for (const variant of variants) {
      if (scenario.mobileOnly && !environment.name.startsWith("mobile")) continue;
      const context = await browser.newContext({
        viewport: { width: environment.width, height: environment.height },
        deviceScaleFactor: environment.deviceScaleFactor,
        isMobile: environment.name.startsWith("mobile"),
        hasTouch: environment.name.startsWith("mobile"),
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: environment.cpuRate });
      await page.addInitScript(() => {
        window.__interactionPerf = { active: false, armed: null, started: 0, frames: [], longTasks: [], milestones: {} };
        const startMeasure = (event) => {
          const perf = window.__interactionPerf;
          if (!perf.armed) return;
          const { name, eventType, key, targetSelector } = perf.armed;
          if (event.type !== eventType || (key && event.key !== key)) return;
          if (targetSelector && !(event.target instanceof Element && event.target.closest(targetSelector))) return;
          perf.armed = null;
          perf.active = true;
          perf.name = name;
          perf.started = event.timeStamp;
          perf.frames = [];
          perf.milestones = {};
          performance.mark(`${name}-start`);
        };
        document.addEventListener("pointerenter", startMeasure, true);
        document.addEventListener("pointerdown", startMeasure, true);
        document.addEventListener("keydown", startMeasure, true);
        document.addEventListener("click", (event) => { if (event.detail === 0) startMeasure(event); }, true);
        window.__armInteractionMeasure = (name, eventType, key, targetSelector) => { window.__interactionPerf.armed = { name, eventType, key, targetSelector }; };
        window.__markInteractionMilestone = (name) => { window.__interactionPerf.milestones[name] = performance.now(); };
        window.__finishInteractionMeasure = () => {
          const perf = window.__interactionPerf;
          const finished = performance.now();
          perf.active = false;
          performance.mark(`${perf.name}-end`);
          const intervals = perf.frames.slice(1).map((time, index) => time - perf.frames[index]);
          const sorted = [...intervals].sort((a, b) => a - b);
          const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
          const frameBudgetMs = 1000 / 60;
          return {
            durationMs: finished - perf.started,
            responseMs: perf.milestones.response === undefined ? null : perf.milestones.response - perf.started,
            visualSettledMs: perf.milestones.settled === undefined ? null : perf.milestones.settled - perf.started,
            terminalStateMs: perf.milestones.terminal === undefined ? null : perf.milestones.terminal - perf.started,
            hiddenMs: perf.milestones.hidden === undefined ? null : perf.milestones.hidden - perf.started,
            frameCount: perf.frames.length,
            frameBudgetMs,
            medianFrameMs: median,
            p95FrameMs: sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0,
            maxFrameMs: sorted.length ? sorted.at(-1) : 0,
            missed60HzFrameSlots: intervals.reduce((total, value) => total + Math.max(0, Math.floor(value / frameBudgetMs) - 1), 0),
            intervalsOver25ms: intervals.filter((value) => value > 25).length,
            longTasks: perf.longTasks.filter((task) => task.startTime >= perf.started && task.startTime <= finished),
            javascriptResources: performance.getEntriesByType("resource")
              .filter((entry) => entry.startTime >= perf.started && /\.(m?js)(\?|$)/i.test(entry.name))
              .map((entry) => ({ name: new URL(entry.name).pathname.split("/").slice(-2).join("/"), durationMs: entry.duration, transferSize: entry.transferSize }))
              .slice(-10),
          };
        };
        try {
          new PerformanceObserver((entries) => {
            window.__interactionPerf.longTasks.push(...entries.getEntries().map((entry) => ({ startTime: entry.startTime, duration: entry.duration })));
          }).observe({ type: "longtask", buffered: true });
        } catch {}
        const sampleFrame = (time) => {
          if (window.__interactionPerf.active) window.__interactionPerf.frames.push(time);
          requestAnimationFrame(sampleFrame);
        };
        requestAnimationFrame(sampleFrame);
      });
      await page.goto(new URL(scenario.route.replace(/^\//, ""), baseUrl).href, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      if (variant.override) {
        await page.addStyleTag({ content: `[data-slot="dialog-overlay"], [data-slot="sheet-overlay"], [data-slot="alert-dialog-overlay"] { -webkit-backdrop-filter: ${variant.override} !important; backdrop-filter: ${variant.override} !important; ${variant.overlayAnimation ? `animation: ${variant.overlayAnimation} !important;` : ""} }` });
      }
      const trigger = page.getByRole(scenario.name === "all-statuses-select" ? "combobox" : "button", { name: scenario.trigger, exact: true }).first();
      await trigger.waitFor({ state: "visible" });
      const triggerSelector = `[data-profile-trigger="${scenario.name}"]`;
      await trigger.evaluate((element, name) => element.setAttribute("data-profile-trigger", name), scenario.name);
      const clickTrigger = async () => {
        const bounds = await trigger.boundingBox();
        if (!bounds) throw new Error(`Trigger has no bounds: ${scenario.name}`);
        const x = bounds.x + bounds.width / 2;
        const y = bounds.y + bounds.height / 2;
        if (environment.name.startsWith("mobile")) await page.touchscreen.tap(x, y);
        else {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.up();
        }
      };

      const overlaySelector = scenario.overlay || '[data-slot="dialog-content"]';
      const overlay = page.locator(overlaySelector).first();
      const measureOpen = async (kind, startOnHover = false) => {
        const name = `${scenario.name}-${kind}-open`;
        await page.evaluate(({ measureName, eventType, target }) => window.__armInteractionMeasure(measureName, eventType, undefined, target), { measureName: name, eventType: startOnHover ? "pointerenter" : "pointerdown", target: triggerSelector });
        if (startOnHover) await page.mouse.move(0, 0);
        await clickTrigger();
        await overlay.waitFor({ state: "visible" });
        await page.waitForFunction((selector) => document.querySelector(selector)?.getAttribute("data-state") === "open", overlaySelector);
        await page.evaluate(() => window.__markInteractionMilestone("response"));
        const backdropFilter = await page.evaluate(() => {
          const node = document.querySelector('[data-slot="dialog-overlay"], [data-slot="sheet-overlay"], [data-slot="alert-dialog-overlay"]');
          return node ? getComputedStyle(node).backdropFilter : null;
        });
        const motion = await page.evaluate((selector) => {
          const overlaySelector = selector.replace("content", "overlay");
          return [...document.querySelectorAll(`${overlaySelector}, ${selector}`)].map((node) => {
            const style = getComputedStyle(node);
            return { slot: node.getAttribute("data-slot"), animationName: style.animationName, animationDuration: style.animationDuration, animationTimingFunction: style.animationTimingFunction, animations: node.getAnimations().map((animation) => ({ playState: animation.playState, duration: animation.effect?.getTiming().duration, currentTime: animation.currentTime })) };
          });
        }, overlaySelector);
        const settledMs = await page.evaluate(async (selector) => {
          const started = performance.now();
          const nodes = [...document.querySelectorAll(selector.replace("content", "overlay")), ...document.querySelectorAll(selector)];
          const animations = nodes.flatMap((node) => node.getAnimations()).filter((animation) => animation.playState === "running" && animation.effect?.getTiming().iterations !== Infinity);
          await Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)));
          await new Promise(requestAnimationFrame);
          window.__markInteractionMilestone("settled");
          performance.mark(`${window.__interactionPerf.name}-settled`);
          return performance.now() - started;
        }, overlaySelector);
        const measurement = await page.evaluate(() => window.__finishInteractionMeasure());
        return { ...measurement, settleWaitMs: settledMs, backdropFilter, motion };
      };
      const measureClose = async () => {
        await page.evaluate((name) => window.__armInteractionMeasure(name, "keydown", "Escape"), `${scenario.name}-close`);
        await page.keyboard.press("Escape");
        await page.waitForFunction((selector) => {
          const element = document.querySelector(selector);
          return !element || element.getAttribute("data-state") === "closed";
        }, overlaySelector);
        await page.evaluate(() => window.__markInteractionMilestone("terminal"));
        const closingMotion = await page.evaluate(async (selector) => {
          const overlaySelector = selector.replace("content", "overlay");
        const nodes = [...document.querySelectorAll(overlaySelector), ...document.querySelectorAll(selector)];
          const animations = nodes.flatMap((node) => node.getAnimations()).filter((animation) => animation.playState === "running" && animation.effect?.getTiming().iterations !== Infinity);
          const motion = nodes.map((node) => {
            const style = getComputedStyle(node);
            return { slot: node.getAttribute("data-slot"), animationName: style.animationName, animationDuration: style.animationDuration, animations: node.getAnimations().map((animation) => ({ playState: animation.playState, duration: animation.effect?.getTiming().duration, currentTime: animation.currentTime })) };
          });
          await Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)));
          await new Promise(requestAnimationFrame);
          window.__markInteractionMilestone("settled");
          return motion;
        }, overlaySelector);
        await overlay.waitFor({ state: "hidden" });
        await page.evaluate(() => window.__markInteractionMilestone("hidden"));
        const measurement = await page.evaluate(() => window.__finishInteractionMeasure());
        return { ...measurement, closingMotion };
      };

      const coldOpen = await measureOpen("first-activation", !environment.name.startsWith("mobile"));
      const coldScreenshot = path.join(outputDirectory, `${scenario.name}-${environment.name}-${variant.name}.png`);
      await page.screenshot({ path: coldScreenshot, animations: "disabled" });
      const coldClose = await measureClose();

      const warmupOpen = await measureOpen("warmup");
      await measureClose();
      const measurements = [];
      for (let run = 0; run < runCount; run += 1) {
        const opening = await measureOpen(`warm-${run + 1}`);
        const closing = await measureClose();
        measurements.push({ open: opening, close: closing });
      }

      const computedBackdrop = coldOpen.backdropFilter;
      report.results.push({
        scenario: scenario.name,
        environment: environment.name,
        viewport: `${environment.width}x${environment.height}@${environment.deviceScaleFactor}x`,
        cpuSlowdown: `${environment.cpuRate}x`,
        effect: variant.name,
        computedBackdropFilter: computedBackdrop,
        cold: { open: coldOpen, close: coldClose },
        warmup: warmupOpen,
        samples: measurements,
        screenshot: path.basename(coldScreenshot),
      });
      await context.close();
    }

    const traceContext = await browser.newContext({ viewport: { width: environment.width, height: environment.height }, deviceScaleFactor: environment.deviceScaleFactor, isMobile: environment.name.startsWith("mobile"), hasTouch: environment.name.startsWith("mobile") });
    if (scenario.mobileOnly && !environment.name.startsWith("mobile")) {
      await traceContext.close();
      continue;
    }
    const tracePage = await traceContext.newPage();
    const traceCdp = await traceContext.newCDPSession(tracePage);
    await traceCdp.send("Emulation.setCPUThrottlingRate", { rate: environment.cpuRate });
    await tracePage.goto(new URL(scenario.route.replace(/^\//, ""), baseUrl).href, { waitUntil: "networkidle" });
    await tracePage.evaluate(() => document.fonts.ready);
    if (traceVariant.override) {
      await tracePage.addStyleTag({ content: `[data-slot="dialog-overlay"], [data-slot="sheet-overlay"], [data-slot="alert-dialog-overlay"] { -webkit-backdrop-filter: ${traceVariant.override} !important; backdrop-filter: ${traceVariant.override} !important; ${traceVariant.overlayAnimation ? `animation: ${traceVariant.overlayAnimation} !important;` : ""} }` });
    }
    const traceFile = path.join(outputDirectory, `${scenario.name}-${environment.name}-${traceVariant.name}-trace.json`);
    const complete = new Promise((resolve) => traceCdp.once("Tracing.tracingComplete", resolve));
    await traceCdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,toplevel,cc,gpu,viz", transferMode: "ReturnAsStream" });
    const traceTrigger = tracePage.getByRole(scenario.name === "all-statuses-select" ? "combobox" : "button", { name: scenario.trigger, exact: true }).first();
    await traceTrigger.click();
    await tracePage.locator(scenario.overlay || '[data-slot="dialog-content"]').waitFor({ state: "visible" });
    await tracePage.waitForTimeout(300);
    await tracePage.keyboard.press("Escape");
    await tracePage.waitForTimeout(300);
    await traceCdp.send("Tracing.end");
    const { stream } = await complete;
    let traceJson = "";
    let eof = false;
    while (!eof) {
      const chunk = await traceCdp.send("IO.read", { handle: stream, size: 1024 * 1024 });
      traceJson += chunk.data;
      eof = chunk.eof;
    }
    await traceCdp.send("IO.close", { handle: stream });
    await writeFile(traceFile, traceJson);
    let traceSummary = { file: path.basename(traceFile), bytes: Buffer.byteLength(traceJson), eventCount: 0, eventTotalsMs: {} };
    try {
      const events = JSON.parse(traceJson).traceEvents || [];
      const totals = {};
      for (const event of events) {
        if (!Number.isFinite(event.dur)) continue;
        const category = /paint|raster/i.test(event.name) ? "paint-raster" : /layout|style|recalc/i.test(event.name) ? "style-layout" : /composit|frame|draw/i.test(event.name) ? "compositing-frames" : /eventdispatch|runtask|functioncall/i.test(event.name) ? "tasks-events" : null;
        if (category) totals[category] = (totals[category] || 0) + event.dur / 1000;
      }
      traceSummary = { ...traceSummary, eventCount: events.length, eventTotalsMs: Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, Number(value.toFixed(2))])) };
    } catch (error) {
      traceSummary.parseError = String(error);
    }
    report.traces.push({ scenario: scenario.name, environment: environment.name, effect: traceVariant.name, ...traceSummary });
    await traceContext.close();
  }
}

await browser.close();
const reportPath = path.join(outputDirectory, "runtime-interaction-report.json");
await writeFile(reportPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ reportPath, browser: report.browser, resultCount: report.results.length, traces: report.traces.length, samples: report.results.length * runCount }, null, 2));
