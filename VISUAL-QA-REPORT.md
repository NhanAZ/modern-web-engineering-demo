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

## Follow-up: design ownership and shared-component traceability

- **Review date:** 2026-12-12. **Baseline source:** `312e06c2e88d993d89a9517b877e5210879ae605`. **Governance source:** `2e8a4de` and `59c98923459cd95e424a799dadaa2fc383aa855c`. The corresponding Modern Web Engineering revisions are `7aca16df68335c6585ac9f0fe46d6a9a100aff36` and `36b14e543e9ebb42519f6f6f7702e7ab329fa5f6`.
- **Authority map:** `DESIGN.md` records product intent and names ownership. Runtime semantic values and global CSS rules live in `src/app/globals.css`; editable shadcn component anatomy, variants, and primitive states live in `src/components/ui/`; app-specific composition lives in `src/components/`. Existing Radix Nova configuration was retained because this repository is Radix-based. No primitive migration or extra dependency was introduced. The design contract dropped duplicated runtime values and shrank from 123 to 112 physical lines.
- **Source inventory:** 119 source files, 187 shared `data-slot` definitions across 181 names, 598 imported shared-component call sites, 58 visual-override candidates, 28 layout-composition call sites, zero direct primitive imports outside `src/components/ui/`, and one native button call site. The override and no-import counts are review leads, not confirmed defects. The five repeated slot names describe internal or variant anatomy; this scan did not establish any duplicate implementation that should be removed.
- **Rendered inventory:** nine routes (`/`, workspace routes, three auth routes, and `/dev/ui/`), 1440×960, Light and Dark, normal motion: 1,816 samples in 598 groups. 1,540 samples (84.8%) mapped to a shared slot definition, with no unknown slots; 276 samples had no `data-slot`. The latter and the absence of exact runtime-callsite attribution remain traceability limits.
- **Audit result:** zero distribution candidates, 24 route/region parity candidates, zero current normative findings, and zero browser errors. A previous run of the same matrix reported 167 parity candidates. Adding composition to the parity key reduced those candidates by 85.6% by excluding unlike compositions from peer comparisons; it did not fix 143 visual defects. The remaining 24 candidates are investigation leads and were not all individually reviewed. Full machine-readable evidence is in [`system-audit-summary.json`](screenshots/governance/system-audit-summary.json); the verbose collector output is intentionally not committed.

### Verified shared defect and evidence

The header account Avatar incorrectly rendered at 30×30 CSS px inside a 36×36 trigger although its shared `data-size="default"` contract is 32×32. The cause was `.account-trigger [data-slot="avatar"]` in `globals.css`, which overrode the shadcn default for the compact header. The rail had a separate, redundant 32px override. Both rules are removed; intended rail composition still uses its own alignment without changing Avatar sizing. The header Avatar now inherits the shared 32px default, centered with a measured 0×0 CSS-pixel center delta. The 48px profile Avatar remains unchanged.

The old Avatar test selected the desktop sidebar trigger rather than the header trigger; another alignment assertion encoded 30px as correct. The corrected test targets `.topbar-actions .account-trigger`, asserts both dimensions, and uses the shared size map for every Avatar composition. Running that regression against the old production page failed with expected 32px / received 30px; it passes against the fix. This is a targeted negative control for this defect, not proof of broad mutation-test coverage.

The before image is the deployed baseline and the after image is a local production-equivalent build of the fix. Both were captured at 1440×960 CSS px, DPR 3, Light, on `/settings/`, after fonts settled, and visually inspected at readable size. Detailed rectangles and computed sizes are in [`avatar-geometry.json`](screenshots/governance/avatar-geometry.json).

| Before | After |
| --- | --- |
| ![Header account Avatar before shared sizing fix](screenshots/governance/before-production-header-context-dpr3.png) | ![Header account Avatar after shared sizing fix](screenshots/governance/after-local-header-context-dpr3.png) |

### Verification and limits

- Modern Web Engineering: `python scripts/validate_skill.py` passed (42 required files, 67 quality/product evaluations, 12 orchestration evaluations; `SKILL.md` 38/500 lines); `node --test tests/design-system-audit.test.mjs` passed 20/20. The exact pushed skill head `36b14e543e9ebb42519f6f6f7702e7ab329fa5f6` passed [GitHub Actions run 48922864435](https://github.com/NhanAZ/modern-web-engineering/actions/runs/48922864435).
- Daymark: static build passed and generated 29 pages with the GitHub Pages base path. Lint and type-check passed. Foundation/component-lab browser checks passed 6/6. The full Playwright suite passed 274 tests with 6 development-only showcase tests skipped; this run used two workers. Targeted Avatar and alignment checks passed after the correction. The exact deployment and production interaction check for the final pushed evidence revision are recorded in the task handoff.
- This focused change fixes one measured shared sizing leak and improves source traceability/peer grouping. It does not prove every component is consistent: 24 parity candidates remain unadjudicated; 58 override candidates are not manually dispositioned; source trace maps shared definitions but not each instance to one call site. The browser audit was desktop-only and did not by itself cover interaction states, mobile layouts, alternate engines, every dynamic value, or all locales. The broader responsive and interaction evidence remains the existing Playwright suite, not an exhaustive visual proof.

\n