# Daymark Interaction Performance Report

**Status:** Runtime profiling, local production-build validation, GitHub Pages deployment, production browser verification, and one Mobile/Desktop PageSpeed Insights report are complete.

## Finding and changes

The original shared Dialog, Sheet, and AlertDialog overlays used a full-viewport `blur(4px)` backdrop with an opacity animation. Command Palette inherits the Dialog overlay. This made backdrop filtering a plausible rendering cost, but it was not the only measured cost.

The strongest first-use cause was loading and mounting Command Palette and Create Task on the activation path. With the baseline production export, a mobile first-open measurement after a 2-second post-hydration idle period took a median **572.1 ms** for Command Palette and **549.4 ms** for Create Task. Importing their code alone did not improve that measurement. Loading and mounting each closed component during idle time reduced the corresponding medians to **186.5 ms** and **173.8 ms**. The idle preload respects Save-Data and 2G signals; hover, focus, click, and shortcuts retain their lazy-load fallback. Create Task resets its local form after the close animation so pre-mounting does not retain stale values.

The shared backdrop now uses a **static `blur(2px)`** value. The overlay no longer animates opacity; Dialog content keeps its short transform/opacity transition, while the mobile Sheet keeps its intentional slide transition. Blur remains because it provides a clear surface boundary: reviewed no-blur screenshots leave the page text and controls sharply visible through the overlay. The controlled results below show a modest blur cost in some cases, not evidence that blur caused the larger first-activation delay.

## Measurement method

- Baseline source revision: `017be9e723c170068266f382cefa9148a7b7bae0`.
- Overlay tuning: `dbccf0563e6cafec8365b1dcc669a32a705d3f59`.
- Idle pre-mount and reset: `2a22311`.
- Production static export served locally with the GitHub Pages base path.
- Chromium **159.0.8154.6**, Windows x64, Playwright and Chrome DevTools Protocol tracing.
- Desktop: 1440×960, DPR 1, no CPU slowdown. Constrained mobile simulation: 390×844, DPR 2, CDP CPU slowdown 4×, headless software renderer. This is not a physical handset or hardware GPU measurement.
- Runtime profiles use five warm open/close samples per treatment and report medians. Open response is the pointer/keyboard event to `data-state="open"`; visual settle includes the running component animation. Close state is the event to `data-state="closed"`; fully hidden includes the exit animation.
- The no-blur treatment is a temporary browser-only override on the same built app. It is a comparison baseline, not a shipped implementation.

## First-use response after idle

Five fresh production-page runs per scenario; the trigger was confirmed hydrated, then the benchmark waited 2 seconds before first activation. The baseline did not mount the overlay until use; the optimized version mounted it closed during idle.

| Scenario | Baseline median | Idle-mounted median | Change | JS transferred by first use after idle |
|---|---:|---:|---:|---:|
| Command Palette | 572.1 ms | 186.5 ms | −67.4% | 278,019 B → 323,594 B |
| Create Task | 549.4 ms | 173.8 ms | −68.4% | 278,019 B → 323,594 B |

The interaction improvement costs **45,575 additional JavaScript bytes** before first use on a normal connection, because both overlay chunks are requested during idle. This is a tradeoff, not a free optimization. Data-Saver and 2G connections skip idle pre-mounting. The measurements do not characterize a tap made immediately after navigation, before the idle callback has run.

## Matched blur comparison

All values are five-run medians from the final production build. “Settled” includes the component animation, so the Sheet’s roughly 233 ms reflects its intentional 200 ms slide as well as event/render time.

| Interaction | Environment | Treatment | Open response | Open settled | Escape to closed state | Escape to fully hidden |
|---|---|---|---:|---:|---:|---:|
| Command Palette | Desktop | 2 px blur | 23.8 ms | 141.4 ms | 14.2 ms | 126.3 ms |
| Command Palette | Desktop | No blur | 23.8 ms | 116.3 ms | 15.3 ms | 118.3 ms |
| Create Task | Desktop | 2 px blur | 25.4 ms | 145.9 ms | 16.9 ms | 134.9 ms |
| Create Task | Desktop | No blur | 25.9 ms | 116.3 ms | 17.6 ms | 117.8 ms |
| Command Palette | Mobile 4× CPU | 2 px blur | 127.9 ms | 145.3 ms | 64.8 ms | 146.9 ms |
| Command Palette | Mobile 4× CPU | No blur | 112.7 ms | 136.1 ms | 62.8 ms | 126.9 ms |
| Create Task | Mobile 4× CPU | 2 px blur | 141.1 ms | 159.2 ms | 86.2 ms | 136.7 ms |
| Create Task | Mobile 4× CPU | No blur | 135.9 ms | 146.2 ms | 82.8 ms | 135.5 ms |
| Navigation Sheet | Mobile 4× CPU | 2 px blur | 108.9 ms | 233.4 ms | 65.7 ms | 224.5 ms |
| Navigation Sheet | Mobile 4× CPU | No blur | 107.0 ms | 232.7 ms | 64.8 ms | 228.4 ms |

The no-blur comparison reduced settled time by **0–30 ms** in these matched runs, while response-time differences were **0–15 ms**. Results varied by scenario and did not show a consistent relationship across 1 px, 2 px, and 4 px static blur probes. A lower radius was chosen for visual restraint, but evidence does not establish that removing blur is necessary. Mobile frame sampling still showed long tasks in every five-run treatment (5/5 openings per scenario, including no blur), so blur removal did not eliminate the dominant main-thread issue.

## Trace and visual evidence

Chrome DevTools Protocol captured five final-treatment traces and three mobile no-blur control traces. One constrained-mobile trace per interaction showed long main-thread click work in both treatments: the longest complete `RunTask` was about **138 ms vs 149 ms** for Command Palette, **186 ms vs 202 ms** for Create Task, and **144 ms vs 177 ms** for the navigation Sheet (blur vs no blur). These are single-trace diagnostics, not repeated performance estimates. The Command trace attributes a long `FunctionCall` to the app’s minified JavaScript chunk; that same work remains without blur. Trace event totals overlap across nested events and are not summed as exclusive CPU or elapsed time.

The final runtime report includes 50 matched open/close samples, per-run frame intervals and long-task observations, and trace metadata. Actual trace JSON files are available for inspection in Chrome DevTools Performance:

- [Five-run final runtime report](performance-evidence/deliverable/final-runtime/runtime-interaction-report.json)
- [Command Palette desktop screenshot, 2 px blur](performance-evidence/deliverable/final-runtime/command-palette-desktop-current.png)
- [Command Palette desktop screenshot, no blur](performance-evidence/deliverable/final-runtime/command-palette-desktop-no-blur.png)
- [Original 4 px blur screenshot](performance-evidence/deliverable/screenshots/dialog-mobile-baseline-blur-4px.png)
- [Create Task mobile screenshot, 2 px blur](performance-evidence/deliverable/final-runtime/create-task-dialog-mobile-constrained-current.png)
- [Create Task mobile screenshot, no blur](performance-evidence/deliverable/final-runtime/create-task-dialog-mobile-constrained-no-blur.png)
- [Mobile navigation Sheet screenshot](performance-evidence/deliverable/final-runtime/mobile-navigation-sheet-mobile-constrained-current.png)
- [Original-source baseline profile](performance-evidence/deliverable/profiles/baseline.json), [idle-mounted first-use profile](performance-evidence/deliverable/profiles/idle-mounted-first-open.json), [static 2 px blur sweep](performance-evidence/deliverable/profiles/blur-2px-static.json), and [no-blur profile](performance-evidence/deliverable/profiles/no-blur.json).
- [Raw Lighthouse CI reports (48 JSON reports)](performance-evidence/deliverable/lighthouse-reports-2026-12-11.zip)
- Trace files: `performance-evidence/deliverable/final-runtime/*-trace.json` and `performance-evidence/deliverable/final-no-blur-control/*-trace.json`.

Screenshot review found that no blur makes underlying text, table rows, and controls compete with the dialog; 2 px blur preserves product context while separating the modal surface. The mobile Sheet remains the slowest to fully hide because it uses the intentional 200 ms slide animation; its state closes promptly, and its measured open settle is essentially unchanged by blur.

## Other runtime surfaces

Dialog, Command Palette, Create/Edit Task Dialog, Sheet/mobile navigation, and AlertDialog were inspected and covered by the shared overlay tests. Appearance Menu and All Statuses Select were separately profiled; they do not use backdrop filtering. Popovers and native HTML drag-and-drop were reviewed in source and exercised by existing functional tests, but do not have a dedicated repeated DevTools trace in this run. No primitive or modal semantics were changed to improve the measurements.

## Validation

- `npm run lint` — PASS.
- `npm run typecheck` — PASS.
- `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run build` — PASS; routes were statically generated.
- `npm run test:e2e -- tests/overlay-transition-and-isolation.spec.ts` — 6 passed, including static overlay blur, reduced motion, close transitions, alert confirmation, and Create Task reset.
- `npm run test:e2e -- tests/app.spec.ts tests/scroll-lock-viewport-stability.spec.ts` — 17 passed, including app flows and overlay scroll-lock behavior.
- Lighthouse CI — 3 runs × 8 representative routes in each device profile. Lighthouse **13.8.0**, Chrome **158**. Desktop route medians: all four categories 100; maximum route-median LCP 0.33 s, TBT 0 ms, CLS 0. Mobile route medians: Performance 98–100, Accessibility/Best Practices/SEO 100; maximum route-median LCP 1.21 s, TBT 178.5 ms, CLS 0. One mobile run reached 250.5 ms TBT, so variability remains visible even though all route medians meet the 95 floor and 200 ms lab guardrail.
- Lighthouse Agentic Browsing accessibility-tree audits passed 3/3 per route; other applicable WebMCP audits were N/A. CrUX field data is unavailable in local Lighthouse CI.

## Production verification

- GitHub Pages deployment run [#48846970163](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48846970163) completed successfully for source revision `2a223116afe533d28941d84b109e574387d075de`.
- Production URL: <https://nhanaz.github.io/modern-web-engineering-demo/>.
- The live `/en-gb/dashboard/` HTML SHA-256 (`63FD98058BA583DC0003E451729045C5CCDBC2B35177DB2B8854DBB82621B9E0`) exactly matched that run's downloaded `github-pages` artifact. This links the inspected live build to the reported source revision and workflow artifact.
- Playwright against the public production base URL: `tests/overlay-transition-and-isolation.spec.ts` — **6 passed**. Coverage included opening/closing Command Palette and Create Task, mobile navigation Sheet at 390×844, AlertDialog confirmation/cancel, reduced-motion behavior, focus restoration, and Create Task form reset. The exact test output and artifact fingerprint are summarized in [production-verification.json](performance-evidence/deliverable/final-runtime/production-verification.json).
- Direct browser inspection of the deployed dashboard and open Command Palette confirmed the live overlay uses static `blur(2px)`, no overlay animation, a 10% black tint, and the intended dark theme; closing restored focus to Search. The browser reported no console errors or warnings. The reviewed screenshot is the live Command Palette over the dashboard.
- Production screenshots were captured after transitions settled and directly reviewed: [desktop dashboard](performance-evidence/deliverable/final-runtime/production-dashboard-en-gb-light-1440.png), [Command Palette](performance-evidence/deliverable/final-runtime/production-command-palette-en-gb-light-1440.png), [Create Task Dialog](performance-evidence/deliverable/final-runtime/production-create-task-en-gb-light-1440.png), [Vietnamese dark mobile navigation Sheet](performance-evidence/deliverable/final-runtime/production-navigation-sheet-vi-dark-390.png), [Vietnamese dark mobile dashboard](performance-evidence/deliverable/final-runtime/production-dashboard-vi-dark-390.png), and [Vietnamese dark mobile Projects](performance-evidence/deliverable/final-runtime/production-projects-vi-dark-390.png). The capture record is in [production-browser-evidence.json](performance-evidence/deliverable/final-runtime/production-browser-evidence.json); deployment, test, and PSI evidence is in [production-verification.json](performance-evidence/deliverable/final-runtime/production-verification.json).
- The local Lighthouse CI deployment job also passed 3 runs × 8 routes for Mobile and Desktop before publishing. Its multi-route results are recorded above and in the linked 48-report archive.

### PageSpeed Insights Web UI

The public [PageSpeed Insights Mobile report](https://pagespeed.web.dev/analysis/https-nhanaz-github-io-modern-web-engineering-demo/xigyt5rvu2p4j02491fz59?form_factor=mobile) and [Desktop report](https://pagespeed.web.dev/analysis/https-nhanaz-github-io-modern-web-engineering-demo/xigyt5rvu2p4j02491fz59?form_factor=desktop) were run through the PSI web interface on **2026-12-12 01:43 (UTC+7)**, after the deployment completed. These are one PSI lab run per form factor, not repeated PSI samples.

| Form factor | Performance | Accessibility | Best Practices | SEO | Agentic Browsing | Lab LCP | Lab TBT | Lab CLS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile | 100 | 100 | 100 | 100 | 2/2 | 0.9 s | 0 ms | 0 |
| Desktop | 100 | 100 | 100 | 100 | 2/2 | 0.2 s | 30 ms | 0 |

PSI used Lighthouse **13.7.0** with Headless Chromium **158.0.8127.107**. The Mobile lab run simulated a Moto G Power with slow 4G; Desktop used a simulated desktop profile. These lab scores are a snapshot, not evidence that overlay interactions are smooth on every physical device. The separate matched runtime measurements and traces above remain the evidence for that claim.

PSI also showed the rolling 28-day, origin-level CrUX Core Web Vitals assessment as **Passed**: mobile LCP 1.6 s and desktop LCP 0.8 s, CLS 0 for both. INP and TTFB were unavailable; no value is inferred for them. This field-data snapshot and the single-run PSI lab scores are distinct from local Lighthouse CI and from interaction traces.

## Limits

No physical low-end device or hardware-accelerated GPU was available, so constrained-mobile and trace results are lab simulations. The PSI Web UI produced an origin-level CrUX CWV pass and LCP/CLS observations, but no INP or TTFB data; it does not provide a real-user conclusion about overlay interaction responsiveness. PSI was sampled once per device profile. The multi-route Lighthouse CI results are repeated but remain lab measurements. Production browser testing covered the listed high-risk overlay flows, not every route and state; broader locale/theme flows were covered by the local E2E suite before deployment.

Community reports [shadcn/ui #327](https://github.com/shadcn-ui/ui/issues/327), [shadcn/ui #830](https://github.com/shadcn-ui/ui/issues/830), and [Radix #2356](https://github.com/radix-ui/primitives/issues/2356) are individual reports, not proof of Daymark’s bottleneck. The [W3C CSSWG blur proposal](https://github.com/w3c/csswg-drafts/issues/13997) remains an open standards discussion. The official [backdrop-filter guide](https://web.dev/articles/backdrop-filter) recommends testing performance; the [animation guide](https://web.dev/articles/animations-guide) supports transform/opacity-based motion where appropriate.
