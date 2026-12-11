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

## Follow-up: constrained form content containment

- **Fix commit:** [`37759c1`](https://github.com/NhanAZ/modern-web-engineering-demo/commit/37759c1cfdeb524cd8b3c41eb3fa0be5ba812adb). **Skill enforcement commit:** [`eebd834`](https://github.com/NhanAZ/modern-web-engineering/commit/eebd8349bbe6fb5fd90c3e5f0d69c4cbf9dc5630).
- **Production:** [Daymark](https://nhanaz.github.io/modern-web-engineering-demo/), deployed from source revision `37759c1cfdeb524cd8b3c41eb3fa0be5ba812adb` by [Pages workflow run 48809233589](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48809233589).

The Edit Task form kept its existing two-column composition. At 768px, the Project field had a 163px grid track but its Select trigger expanded to 184.72px from intrinsic minimum sizing, crossing the 16px peer gap and overlapping Assignee by approximately 5.72px. Although the caller set `w-full`, the trigger and Radix Select.Value retained intrinsic minimum widths; the value primitive does not forward styling props, so a direct class on `SelectValue` would not constrain it. A long option also exposed an unconstrained popup width and clipped single-line item text.

The shared fix gives form fields and Select values the correct shrink boundary, caps Radix Select content with the primitive's available-width variable, and wraps long option text inside the official SelectItem composition. The mobile form track uses `minmax(0, 1fr)`. No dialog enlargement, additional gap, shortened fixture, hidden overflow, or control removal was used. The full option remains available in the menu while the one-line trigger truncates intentionally.

The earlier checks missed the problem because the dialog was covered only at a narrow single-column viewport and assertions focused on document/container overflow rather than each control's allocated Grid track and peer clearance. They also used only normal-length data, so Select's intrinsic min-content contribution was not exercised. The new regression fills the real Edit Task data with long spaced and unbroken project names, measures field/trigger/value/chevron bounds and popup viewport clearance, and opens the real Select. Its mutation applies the former intrinsic sizing rules; the regression confirms the trigger crosses its allocated field and dialog, and the captured image shows the original overlap. The initial pre-fix geometry run failed all four then-existing cases; the final six-case suite passes locally and against production.

### Evidence

- ![Edit Task at 768px after the fix, production capture](screenshots/visual-review/layout-containment/edit-task-768-after.png)
- ![Mutation restoring intrinsic sizing at 768px, reproducing overlap](screenshots/visual-review/layout-containment/edit-task-768-mutation-before.png)
- ![Long unbroken project option wrapping inside the 390px Select popup](screenshots/visual-review/layout-containment/project-options-390-after.png)
- ![390px Edit Task dialog with long selected project value](screenshots/visual-review/layout-containment/edit-task-390-stress-after.png)

Local validation against a correctly built GitHub Pages export: production build, lint, type-check, message validation (481 message keys/placeholders), preview contract, skill validator (42 required files; 64 product/quality and 12 orchestration evaluations), and validator unit tests (21/21) passed. Playwright passed: layout containment 6/6; shared component lab 5/5; layout/form/dialog/Sheet/overlay suites 49/49; table/dashboard composition suites 8/8. The existing cross-route spatial audit inspected 1,156 content-container instances across five page types, English/Vietnamese, light/dark, and mobile/desktop; it passed. The new 6-case layout suite also passed against the public production URL.

GitHub Actions passed the complete browser suite (251 passed, 6 skipped), the three-run Mobile and Desktop Lighthouse gates, and Pages deployment. The skipped cases are the already documented development-only showcase tests excluded from the production suite. Production screenshots above were captured by Playwright after deployment and directly inspected. Browser coverage for this follow-up was Chromium only; Firefox and WebKit were not run. The tests stress the reported project Select composition and do not prove every arbitrary content value or future composition defect-free.
