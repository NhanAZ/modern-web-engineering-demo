# Screenshot-Driven Visual QA Report

## Scope and method

- **Review date:** 2026-12-11.
- **Target:** Daymark static demo, base path `/modern-web-engineering-demo/`.
- **Browser:** Playwright Chromium 159.0.8154.6, DPR 1; viewport dimensions are CSS pixels.
- **Coverage:** English and Vietnamese workspace routes (`tasks`, `dashboard`, `projects`, `settings`), plus representative landing, authentication, sidebar, Select, and task-dialog states. The shared header was measured at 390, 820–922, 939–940, 1000–1024, 1120–1121, and 1440px where applicable, in light and dark themes. Other reviewed views covered mobile, tablet, laptop, and desktop page types.
- **Capture review:** 11 representative page/interaction captures were opened and visually inspected. Production images were captured after `document.fonts.ready`, image decoding, and two animation frames; the brand mark resolved at 150px intrinsic width. The before/after header crops below were also opened at readable size and checked against measured geometry.

## Finding and correction

The workspace top bar switched to its full desktop composition above 820px. At intermediate widths the route breadcrumb and non-shrinking search/action controls competed for space. The breadcrumb duplicated the page heading immediately below it.

Before the fix, the production build failed the boundary regression at 821px: document width was 877px for an 821px viewport, and the final action exceeded the top bar's right content boundary by 83.625px. English also crossed the intended inset at 900px and 921px. Vietnamese copy required a wider compact interval: at 1000px the final action exceeded the intended inset by 6.047px. The first correction hid the redundant breadcrumb through 1009px. GitHub's Linux Chromium then caught two more Vietnamese failures at 1010px: the final action exceeded the right content boundary by 3.438px on `tasks` and `dashboard`. This showed the Windows-local matrix understated the needed interval because browser/font metrics differed. The correction now keeps the duplicate breadcrumb hidden through 1023px and restores it at 1024px, with a page heading still identifying the route.

The fix is scoped to the measured desktop interval. It does not force equal control widths or change mobile, wide-desktop, table-scroll, or navigation behavior.

## Before and after evidence

All images use the `tasks` route unless named otherwise. Before images were captured from deployed revision `61ae5cb`; after images were captured from production after Pages deployed revision `5fe5aea`.

| Case | Before | After |
| --- | --- | --- |
| English, 821px, light, full page | ![English 821px before, full page](screenshots/visual-review/tasks-821-before-full.png) | ![English 821px production after, full page](screenshots/visual-review/prod-tasks-821-light-full.png) |
| English, 821px, light, toolbar detail | ![English 821px before, toolbar](screenshots/visual-review/tasks-821-before-topbar.png) | ![English 821px production after, toolbar](screenshots/visual-review/prod-tasks-821-light-topbar.png) |
| Vietnamese, 1000px, light, full page | ![Vietnamese 1000px before, full page](screenshots/visual-review/tasks-vi-1000-before-full.png) | ![Vietnamese 1000px production after, full page](screenshots/visual-review/prod-vi-tasks-1000-light-full.png) |
| Vietnamese, 1000px, light, toolbar detail | ![Vietnamese 1000px before, toolbar](screenshots/visual-review/tasks-vi-1000-before-topbar.png) | ![Vietnamese 1000px production after, toolbar](screenshots/visual-review/prod-vi-tasks-1000-light-topbar.png) |

A dark-theme boundary pair was reviewed after the fix:

![English 821px production after, dark theme, full page](screenshots/visual-review/prod-tasks-821-dark-full.png)
![English 821px production after, dark theme, toolbar detail](screenshots/visual-review/prod-tasks-821-dark-topbar.png)

The 821px Tasks table retains its intentional horizontal scrolling within the table container; the document itself no longer overflows horizontally.

## Regression and technical evidence

- The Playwright boundary test measures document overflow and each visible top-bar action against computed top-bar padding, with a 1 CSS-pixel tolerance. It covers 101 route/viewport/theme cases, all four English and Vietnamese workspace routes, the 821px mobile/desktop switch, dense Vietnamese widths from 1009–1020px, and both sides of the 1023/1024px breadcrumb transition.
- Against the old production app, the original 44-case version reproduced the defect: **25 passed, 19 failed**. The first fix's GitHub run then caught the remaining 1010px Vietnamese defects: **186 passed, 6 skipped, 2 failed** in [run 48777770340](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48777770340). This verified that the test exposed a platform-specific gap before the final correction.
- Against the final production URL, the 101-case boundary suite passed **101/101** using Chromium 159.0.8154.6 / DPR 1. The final CI browser suite passed **244, skipped 6, failed 0** in 5.7 minutes; the skips are development-only component showcase cases excluded by the production suite configuration.
- `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run build`: **PASS**, static export generated 29 pages. CI repeated the static export and verified the target-host preview.
- `npm run lint`: **PASS**; `npm run typecheck`: **PASS**; `npm run validate:messages`: **PASS**, 481 message keys/placeholders.
- Skill commit `ed26784` validation passed: 39 required files, 63 product/quality cases, 12 orchestration cases, `SKILL.md` 37 lines; validator unit tests **21/21 passed**. Skill CI [run 48777729012](https://github.com/NhanAZ/modern-web-engineering/actions/runs/48777729012) passed.

## Deployment verification

**Status: PASS.** GitHub Pages workflow [run 48780208688](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48780208688) completed successfully from source revision [`5fe5aea`](https://github.com/NhanAZ/modern-web-engineering-demo/commit/5fe5aea544faf9025084db19b5fbdcb2cdd95674). Its build job passed the static export, modal scroll-lock checks, full Playwright suite, and three-run Mobile/Desktop Lighthouse gates; the Pages deploy job succeeded. Playwright then tested the public [`Daymark tasks route`](https://nhanaz.github.io/modern-web-engineering-demo/tasks/) at all 101 route/viewport/theme cases. Production screenshots and CSS geometry were directly reviewed. The brand mark asset resolved from the published base-path URL.

## Limits

- Visual review and browser automation used Chromium only. Firefox and WebKit were not run.
- The screenshots demonstrate this specific responsive defect and its correction; this is not a claim that every possible route/state/viewport combination is visually defect-free.
- A single Daymark exercise does not establish a general causal improvement in agent quality or token efficiency.
