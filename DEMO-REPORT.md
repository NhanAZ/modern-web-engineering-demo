# Daymark Rebuild Report

## Delivery

- Live URL: https://nhanaz.github.io/modern-web-engineering-demo/
- Source repository: https://github.com/NhanAZ/modern-web-engineering-demo
- Workspace location: `examples/demo/`
- Execution mode: REBUILD
- Previous frontend baseline: tag `daymark-pre-rebuild-2026-12-10`, commit `5a780020a1c4b059afe25b32803fdca8ced68c09`
- Skill source: the updated local `modern-web-engineering` working tree based on commit `4dc93fad06bcbdb1067c46e697737931e7ef03f8`. That tree had uncommitted skill changes at execution time. The skill was not modified during this rebuild.
- External skills used: None. No optional external design skill was installed or loaded.
- Deployment target: the existing GitHub Pages workflow and repository. No other site or workflow was changed.

## Rebuilt screens

- `/`: product landing page and workspace entry point.
- `/dashboard/`: workspace overview, metrics, progress, activity, and upcoming work.
- `/projects/`: searchable, filterable, sortable, paginated project table and project actions.
- `/tasks/`: task list and Kanban board with create, edit, details, move, and delete flows.
- `/settings/`: profile, preferences, notifications, appearance, theme, density, and reset flows.
- `/sign-in/`, `/sign-up/`, and `/forgot-password/`: simulated authentication screens with validation. Credentials are not sent or stored.
- `/vi/` and `/vi/{dashboard,projects,tasks,settings,sign-in,sign-up,forgot-password}/`: Vietnamese routes.
- `/en-gb/` and `/en-gb/{dashboard,projects,tasks,settings,sign-in,sign-up,forgot-password}/`: English (UK) routes.
- `/dev/ui/`: development-only component showcase. The production export does not include it.

The original unprefixed English routes remain available. Project, task, settings, and theme data remain in browser local storage. No backend or real authentication was added.

## Component coverage

The product uses the existing shadcn/ui component system and its installed Radix primitives in real flows: buttons and icon buttons, inputs and textarea, Select, Popover + Command combobox, dropdown menus, command palette, checkboxes, radio groups, switches, slider, tabs, accordion, dialog, alert dialog, sheet, toast, badges, avatars, breadcrumbs, responsive sidebar, data table, pagination, calendar/date picker, charts, progress, skeleton, spinner, and loading/empty/error states. The shared Sidebar supports tooltips but no production screen currently supplies a tooltip. ContextMenu has no production use.

## Validation

- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- Static production export with `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run build`: **PASS**. The build exported the original routes and generated English (UK) and Vietnamese routes.
- `npm run test:e2e` with the Pages base path: **PASS**, 9 Playwright scenarios (23.3 seconds) covering route loads/refresh, localization, themes, search/filter/sort/pagination, project and task CRUD, Kanban drag, settings, simulated authentication, and responsive navigation.
- Task board drag scenario rerun after correcting the test pointer origin: **PASS**.
- Browser review of exported app: **PASS** for desktop and mobile landing, light and dark dashboard, Vietnamese dark dashboard, projects, Kanban, dark settings, sign-in, and forgot-password. The screenshots were opened and visually inspected.
- Additional live browser interaction review: **PASS** for direct route navigation, Light/Dark theme token changes, task creation dialog, date picker, and Projects navigation.
- CTA semantic color and portal theme consistency assertions: **PASS**.
- Browser console and same-origin network errors in tested flows: **none observed**.
- Cross-browser behavior beyond Chromium, full WCAG 2.2 AA conformance, field Core Web Vitals, and formal Lighthouse scoring: **NOT VERIFIED**.

## Screenshots

- [Landing (Vietnamese)](./screenshots/landing-vietnamese-desktop.png)
- [Landing (desktop)](./screenshots/landing-desktop.png)
- [Landing (mobile)](./screenshots/landing-mobile.png)
- [Dashboard (light)](./screenshots/dashboard-light.png)
- [Dashboard (dark)](./screenshots/dashboard-dark.png)
- [Dashboard (Vietnamese, dark)](./screenshots/dashboard-vietnamese-dark.png)
- [Projects](./screenshots/projects.png)
- [Tasks (Kanban)](./screenshots/tasks-board.png)
- [Settings (dark)](./screenshots/settings-dark.png)
- [Sign in](./screenshots/sign-in.png)
- [Forgot password](./screenshots/forgot-password.png)

## Writing-style review

- Reviewed English and Vietnamese product copy, page metadata, sample project/task descriptions, documentation, reports, and validation messages using `modern-web-engineering/references/writing-style.md`.
- Kept locale keys, interpolation placeholders, product behavior, routes, and visual structure intact. Added one distinct pricing note in each locale to avoid repeating the payment disclaimer.
- `npm run validate:messages`: **PASS**, 417 keys with matching locale structure and placeholders across English and Vietnamese.
- `npm run lint`, `npm run typecheck`, and the static production build: **PASS**.
- Playwright: **PASS**, 13 tests. Reviewed the English and Vietnamese desktop landing pages, the English mobile landing page, and representative dashboard views after capture.
- Production verification for commit `2aea550e727519e00c449d5491b47d2138017589`: GitHub Actions run [48395702396](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48395702396) **PASS**. All 13 Playwright tests passed against the live site in 30.8 seconds. Opened and visually reviewed the English desktop, Vietnamese desktop, and English mobile screenshots captured from production.
- Auth remains a local demo flow. The interface does not send or store sign-in credentials.

## Deployment status

- GitHub Actions deployment: **PASS** ([run 48368098738](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48368098738)) for rebuild commit `2714b026c843629d7da878f4d777f8e610e00116`.
- Production browser verification: **PASS** at the live URL. Opened the English landing page, loaded `/vi/dashboard/` directly (`lang=vi-VN`), switched to Dark, opened the localized task dialog, and navigated client-side to `/vi/projects/` while preserving locale.
- Previous frontend remains recoverable at tag `daymark-pre-rebuild-2026-12-10`.

## Alignment and geometry audit

- Execution mode: **AUDIT**. Existing screens, product behavior, and visual direction were preserved. This pass corrected measured component alignment defects without removing icon containers or status badges.
- Skill revision: `f7aebacd91e375ef33fa1150025853ae541f2480` (includes the Alignment & Geometry Quality Gate). Skill validation passed: 30 required files, 38 evaluation cases, and `SKILL.md` at 50/500 lines.
- Root causes corrected: a broad landing preview selector overrode shared icon-frame layout, public navigation wrapped Vietnamese labels at tablet width, the mobile locale control clipped Vietnamese text, project action menus wrapped labels, the task editor used a text glyph for its chevron, and a runtime date caused a UTC-to-local hydration mismatch during static rendering.
- Fixes: narrowed the preview selector, normalized SVG display and flex/grid centering, preserved icon frames and status chips, added a responsive public navigation row, widened the locale control, used a Lucide chevron, sized project menus for single-line labels, and fixed the demo timeline reference date so static markup stays deterministic across time zones.
- Geometry targets: relevant row, icon-frame, text, badge, button, and overlay pairs are measured with Playwright bounding boxes. Geometric center delta is at most 1 CSS px where the design calls for centering. At the time of this audit, Select used item-aligned geometry. The system-wide follow-up below replaces that default with a detached popup and explains the earlier regression.
- Browser coverage: dashboard and landing rows at 390px and 1440px. The suite checks settings tabs at 768px, locale and theme menus, status Select, project action menus, the task dialog and calendar, plus button icon/label geometry across all 16 English and Vietnamese routes at 390px. It checks Vietnamese public navigation for wrapping and overflow at 768px. The live Pages suite also verifies direct route loads and refreshes, language changes, CRUD flows, mobile navigation, overlays, and browser errors.
- Component screenshots: [reviewed component screenshots](./screenshots/components/), including row details, locale menus, theme menu, action menu, status Select, dialog, calendar, navigation sheet, and settings tabs. The project action menu screenshot was reviewed after fixing its wrapped labels.
- Latest local validation: `TZ=UTC NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run build` **PASS** with 29 statically exported routes. `npm run lint` and `npm run typecheck` both **PASS**. Local `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run test:e2e` **PASS** with 13 tests in 22.9 seconds. The UTC build reproduced the deployment time-zone boundary and passed after the deterministic demo-date fix.
- Latest production validation: all 13 Playwright tests passed against `https://nhanaz.github.io/modern-web-engineering-demo/` (28.8 seconds), including direct route refreshes, locale changes, all measured geometry assertions, and console/network error checks. GitHub Actions run [48385722139](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48385722139) completed successfully for website commit `d9e6275db8b8bde545c89669b7c1a19dbb37fa3a`.
- Deployment workflow: the build/test and deploy stages now run in separate jobs. A confirmed GitHub Pages artifact-index visibility race occurred when `deploy-pages` immediately queried an artifact uploaded in the same job. The split workflow passed in run 48385722139.
- Optional external skills loaded for this audit: **None**. The audit used the skill's own geometry contract and the existing project design system.
- Remaining limitations: cross-browser rendering beyond Chromium, formal WCAG 2.2 AA conformance, field Core Web Vitals, and a formal Lighthouse score remain **NOT VERIFIED**.

## System-wide overlay regression follow-up

- Root cause: the shared Radix Select wrapper defaulted to `position="item-aligned"`. This primitive mode intentionally places the selected option over its trigger. An earlier regression assertion expected the selected option to align with the trigger, and the application tests opened only a representative filter without measuring popup geometry. The previous fix therefore did not prevent the same default from affecting other Select instances.
- Production baseline: commit `c73b125dfec5e544eccb383f82183ec20ed4b931` was served by successful Pages run [48396565807](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48396565807). A Playwright run against that production site reproduced the overlap at Projects `Select 1` before the shared fix.
- Shared fix: `src/components/ui/select.tsx` now defaults to `position="popper"` and `sideOffset={4}`. Radix collision handling remains active. The fix keeps Select components in place and gives all app Selects the same detached menu behavior. The outdated geometry assertion now requires a popup anchored outside its trigger.

| Component | Source call sites found | Shared fix | Runtime instances tested | Not verified |
| --- | ---: | ---: | ---: | --- |
| Select | 13 total, 12 in product screens and 1 showcase-only | 1 shared wrapper | 180, covering every active instance across two project/task-list pages, task board, task detail, task editor, and Settings in five contexts | Showcase-only instance is not reachable in the production build. |
| DropdownMenu | 8 total, 7 in product screens and 1 showcase-only | 0 needed | 259, every visible trigger across paginated Projects and task lists, task board, Settings tabs, landing, dashboard, authentication, and mobile navigation | Showcase-only instance is not reachable in the production build. |
| Popover | 3 total, 2 in the task editor and 1 showcase-only | 0 needed | 10, the Due Date calendar and Assignee combobox in each context | Showcase-only instance is not reachable in the production build. |
| DatePicker | 1 product use and 1 showcase use | 0 needed | 5 geometry checks plus the existing date-selection flow | Showcase-only instance is not reachable in the production build. |
| Combobox | 1 product use, composed from Popover and Command | 0 needed | 5 geometry checks plus the existing assignee selection flow | None in the active task editor. |
| Dialog and AlertDialog | 8 total, 6 product flows and 2 showcase-only | 0 needed | Existing Playwright flows cover task create/edit/delete, project create/delete, Settings reset, and the command palette. | Full geometry matrix for each dialog variant was not part of this positioning fix. |
| Tooltip | 1 optional renderer in the shared Sidebar component; 0 active callers | 0 | 0 active runtime instances | Not applicable to current product screens. |
| ContextMenu | 0 | 0 | 0 | Not used by the product. |

- Regression matrix: English desktop 1440×900, English dark mobile 390×844, Vietnamese light mobile 390×844, Vietnamese dark desktop 1440×900, and English (UK) light tablet 768×1024. It opened all 36 active Selects in each context, including every data row across both project/task-list pages, task board, task detail, task editor, and Settings. It measured trigger-to-popup bounds, collision-resolved side, 3–5 px gap, viewport bounds, positioned overlay styles, semantic surface color, and Escape dismissal. All 259 visible DropdownMenu triggers and 10 task-editor Popover/Combobox instances received bounding-box and surface checks.
- Screenshots: 75 component-level captures were produced from the production run. Twenty were opened and visually reviewed across all five contexts and Select, DropdownMenu, DatePicker, and Combobox states; four representative captures were reopened from the live run. Representative files include [Projects status Select](./screenshots/components/dropdown-system/en-light-desktop-projects-status.png), [mobile All statuses Select](./screenshots/components/dropdown-system/en-dark-mobile-tasks-all-statuses.png), [Vietnamese board status Select](./screenshots/components/dropdown-system/vi-dark-desktop-tasks-board-status.png), [page-two task status Select](./screenshots/components/dropdown-system/en-dark-mobile-tasks-page-two-status.png), [task detail Select](./screenshots/components/dropdown-system/en-light-desktop-task-details-status.png), [Due Date calendar](./screenshots/components/dropdown-system/en-dark-mobile-due-date-calendar.png), [Assignee combobox](./screenshots/components/dropdown-system/en-dark-mobile-assignee-combobox.png), and [project action menu](./screenshots/components/dropdown-system/en-light-desktop-projects-menu.png).
- Skill hardening: skill commit `dbcba86ea8ed33db85c5cdb34bc1fab7d5e92832` adds required root-cause propagation, pagination-aware instance discovery, deployment verification, validator checks, and evaluation coverage for all-instance fixes and deployed revision checks.
- Local checks: skill validation **PASS** (31 files, 45 evaluation cases, 53-line `SKILL.md`); lint **PASS**; type-check **PASS**; message validation **PASS** (417 English/Vietnamese keys); static build **PASS** (29 routes); full local Playwright suite **PASS** (18 tests in 1.7 minutes). Its five-context overlay matrix tested 180 Selects, 259 DropdownMenus, and 10 task-editor Popover/Combobox instances. The suite logs no browser console errors, page errors, or same-origin HTTP errors.
- Production deployment: **PASS** for implementation commit `0036df6b9afcc205068abaaf3fa008c49d39fee6`, GitHub Actions run [48404064405](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48404064405). The build/test and Pages deployment jobs both completed successfully.
- Production browser verification: **PASS**. The full 18-test Playwright suite passed against [https://nhanaz.github.io/modern-web-engineering-demo/](https://nhanaz.github.io/modern-web-engineering-demo/) in 1.8 minutes. It measured 180 Selects, 259 DropdownMenus, and 10 Popover/Combobox instances across English and Vietnamese, light and dark, desktop/tablet/mobile, pagination pages, and the public, application, and authentication routes. No page errors, console errors, or same-origin HTTP errors were recorded.

## Micro-level component alignment regression

- Scope: **AUDIT**. Preserved Daymark's product, Radix UI primitive family, design direction, routes, and existing behavior.
- Configuration check: `npx shadcn info --json` reports `base: radix`, `style: radix-nova`, and Radix-backed component sources. The saved Base UI/Nova preset is a default for new projects, not a reason to migrate this existing app. No primitive-family migration was made.
- Root causes found:
  - RadioGroup, Checkbox, and Switch styling used Base UI `data-checked` selectors while the configured Radix components render `data-state="checked|unchecked"`. The selected RadioGroup and Checkbox surfaces therefore missed their intended state styles.
  - Descendant selectors `.appearance-option span`, `.switch-row span`, and `.profile-summary span` applied copy spacing to internal RadioGroup, Switch, and Avatar elements. The profile Avatar fallback was shifted down by 3 CSS px.
  - The Switch unchecked track used the low-contrast `--input` token. A semantic neutral `--switch-off` token now provides separation in both themes.
  - Slider orientation utilities did not match the rendered Radix `data-orientation` attribute. The density slider also received its accessible label on the root instead of its thumb.
- Shared fixes: state selectors now match Radix; copy selectors target only copy; Slider styles match the actual orientation attribute and pass its label to the rendered thumb; the Switch uses the semantic off-track token. `settings-screen.tsx` retains horizontal keyboard RadioGroup navigation and has a tested arrow-key path.
- Regression proof: `tests/micro-alignment.spec.ts` was observed failing before the shared fixes for the radio indicator/CSS state, Checkbox selected styling, and inherited Avatar geometry. It now measures interior boxes, relevant computed styles, state colors/contrast, focus/keyboard behavior, both themes, DPR 1/2, 390 px mobile and 1440 px desktop. The page-scale check uses Chromium CDP `Emulation.setPageScaleFactor` at 1.25; this is page-scale emulation, not a change to browser chrome zoom.
- Runtime inventory measured by the micro-alignment suite:

| Component family | Unique production instances enumerated | Theme/state executions | Result |
| --- | ---: | ---: | --- |
| RadioGroup options | 5 | 10 option/state checks across Light and Dark | PASS, measured indicator and dot interiors |
| Checkboxes | 6 | 12 checked/unchecked checks across Light and Dark | PASS, every visible Projects checkbox |
| Switches | 3 | 12 checks across both states and themes | PASS, thumb centering, end inset and contrast |
| Sliders | 1 | 2 theme runs | PASS, thumb, track, range and keyboard value change |
| Icon-bearing Buttons | 23 | 46 route/theme checks | PASS across landing, workspace, settings and auth routes |
| Badges | 13 | 26 route/theme checks | PASS, text centering and contrast |
| Avatar fallbacks | 25 | 50 route/theme checks | PASS, frame, initials, baseline and contrast |

- Directly opened and reviewed component screenshots for RadioGroup, Checkbox, checked/unchecked Switch, Slider including focus, Button icon, Badge label, Avatar fallback, and Light/Dark Dashboard. Examples: [RadioGroup Light](./screenshots/components/radio-system-light-1440-dpr-1.png), [RadioGroup Dark mobile at DPR 2](./screenshots/components/radio-system-dark-390-dpr-2.png), [unchecked Switch Light](./screenshots/components/switch-unchecked-light-1440.png), [unchecked Switch Dark](./screenshots/components/switch-unchecked-dark-1440.png), [focused Slider Dark](./screenshots/components/slider-control-focused-dark-1440.png), [Dashboard Light](./screenshots/components/dashboard-micro-alignment-light-dpr-1.png), and [Dashboard Dark](./screenshots/components/dashboard-micro-alignment-dark-dpr-2.png).
- Local verification: static production build **PASS** (29 routes); `npm run lint` **PASS**; `npm run typecheck` **PASS**; `npm run validate:messages` **PASS** (417 keys); full Playwright **PASS** (21 tests, 2.1 minutes), including the micro-alignment, component-geometry, and exhaustive overlay suites. Micro-alignment inventory total: 76 unique production component instances, rechecked across their applicable themes and interaction states. Skill validator **PASS** (31 files, 46 evaluation cases, 53-line entrypoint).
- Skill change: mandatory inner-component geometry evidence, computed/inherited style checks, registered Playwright interior targets, and evaluation case `measure-inner-indicator-geometry` were added without expanding `SKILL.md`.
- Skill revision used: `25019e6d7a42e3f3bfe1ac129882f2fa8216c747`. This commit is local in the skill workspace; that repository has no configured remote.
- Production deployment: **PASS** for source commit `4786f359a133b65bc3159037efe17b521301b5ea`, GitHub Actions run [48415643396](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48415643396). Both the full build/test job and Pages deploy job succeeded.
- Production browser verification: **PASS** at [https://nhanaz.github.io/modern-web-engineering-demo/](https://nhanaz.github.io/modern-web-engineering-demo/). All 21 Playwright tests passed against the live site in 2.0 minutes. This included all 10 RadioGroup options across Light/Dark contexts, all 6 visible Projects Checkboxes and states, 3 Switches in both states, the Settings Slider, and 23 icon-bearing Buttons, 13 Badges, and 25 Avatar fallbacks across eight route families. The overlay suite opened and measured 180 Selects, 259 DropdownMenu triggers, and 10 Popover/Combobox instances in English, Vietnamese, and English (UK). Focused production captures were opened and visually reviewed for RadioGroup, Switch, Slider, Avatar, and component/dashboard states.
- Not verified: non-Chromium rendering, real browser-chrome zoom (Chromium page-scale emulation at 1.25 and DPR 1/2 were checked), full WCAG conformance, and field Core Web Vitals.

## Spatial consistency and content-containment regression

- Scope: **AUDIT**. Preserved Daymark's visual direction, route structure, product behavior, component types, and existing data. No full rebuild or unrelated feature work was performed.
- Root cause: Overview's bordered `.surface.status-counts` declared `padding: 0 18px 18px`, so its computed block-start inset was `0px`, block-end inset was `18px`, and inline insets were `18px`. The Work by status heading was outside that bordered surface, so it did not contribute internal top clearance. This was a composition and box-model defect.
- Shared correction: added the semantic `--surface-content-inset` token (20px above 620px and 16px at or below 620px) and reusable `.surface-content` variant. Applied it to Work by status, Settings sections, and the component showcase, consolidating their previous page-specific inset declarations. Existing chart rows and bordered surfaces remain intact.
- System-wide audit: the Playwright spatial audit measured **1,348 rendered content-container instances** over landing, dashboard, projects, tasks, settings, Settings tabs, task list and board, form controls, tables, dialogs, alert dialogs, Select, DropdownMenu, Combobox and calendar Popover. Coverage included English and Vietnamese, Light and Dark themes, mobile (390px) and desktop (1440px); the affected chart additionally covered tablet (768px). The count represents rendered measurements across repeated test contexts, not unique source components.
- Regression proof: the chart test reproduced a **0px top inset before the fix**. The post-fix regression asserts computed token padding, actual first/last row clearances on all four sides, at-most-1px inset asymmetry, and no clipping across 12 locale/theme/viewport combinations. The broad audit checks content bounds, minimum edge clearance, sibling inset consistency, and overflow/clipping; it also opens and captures production Select, DropdownMenu, AlertDialog, task Dialog, Combobox Popover, and calendar Popover states.
- Visual review: opened and directly reviewed the production-run Work by status screenshots plus Vietnamese Dark dropdown and calendar Popover captures. The chart has balanced insets in both themes and locales at the reviewed sizes. The focused 12-image chart matrix is in [screenshots/components](./screenshots/components/).
- Local validation: `npm run validate:messages` **PASS** (417 keys); `npm run lint` **PASS**; `npm run typecheck` **PASS**; `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run build` **PASS** (29 statically generated routes); full Playwright **PASS**, 23 tests in 2.0 minutes. The spatial test measured all 1,348 content-container instances.
- Production validation: the full 23-test Playwright suite **PASS** against [the live GitHub Pages URL](https://nhanaz.github.io/modern-web-engineering-demo/) in 2.1 minutes, including direct route refresh, English/Vietnamese, Light/Dark, responsive layouts, component interaction flows, and measured content insets. The chart measured exactly 16px on mobile and 20px on tablet/desktop on all four sides in all 12 combinations.
- Deployment: **PASS** for implementation commit `dc79a8f60935e812c04fe92de0f307f3991b1c9d`, GitHub Actions run [48422819144](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48422819144). Both the build/test job and Pages deployment job succeeded.
- Skill update: local skill commit `ba58a43fde21f0cef69e4604c4ff88aa2d456108` makes Spatial Consistency & Content Containment part of mandatory Micro-level Visual QA and adds a failing Playwright template contract and evaluation case. The skill repository has no configured remote, so this commit is preserved locally but could not be pushed.
- Remaining limitations: cross-browser rendering beyond Chromium, formal WCAG 2.2 AA conformance, real-user field Core Web Vitals, and real browser-chrome zoom were not measured in this pass.

## Overlay boundary clearance and Spatial Integrity

- Scope: **AUDIT**. Preserved the Daymark design, functionality, Radix primitives, and existing route structure. No full rebuild or component substitution was performed.
- Root cause: the shared Radix `DropdownMenu`, `Popover`, and `Tooltip` wrappers enabled collision avoidance but inherited the primitive default of `collisionPadding=0`; Select defaulted to 10px. Collision handling could therefore reposition a wide, right-aligned account menu to the viewport edge with no safety gap. The production baseline measured the account popup at `x=0` in a 1440px viewport. Official API references: [Radix Dropdown Menu](https://www.radix-ui.com/primitives/docs/components/dropdown-menu), [Popover](https://www.radix-ui.com/primitives/docs/components/popover), [Select](https://www.radix-ui.com/primitives/docs/components/select), and [Tooltip](https://www.radix-ui.com/primitives/docs/components/tooltip).
- Shared correction: `src/lib/overlay-positioning.ts` defines one policy for the shared DropdownMenu (including submenus), Select, Popover, and Tooltip wrappers. Native collision avoidance remains enabled, with shared `collisionPadding=12.5px` to produce a measured minimum of 12px despite fractional popup dimensions. All anchored wrappers now default to `sideOffset=4` and `alignOffset=0`; the primitive's default viewport/clipping-boundary behavior is retained. No local coordinates, CSS offsets, or component substitutions were added. `DESIGN.md` records the policy and documented edge-attached/full-screen exceptions.
- Active overlay inventory: 36 Selects, 65/44/44/65/41 DropdownMenu triggers, and 2 Popover compositions (DatePicker and Combobox) were opened in the five production contexts below: **180 Select openings, 259 DropdownMenu openings, and 10 Popover openings (449 total)**. The production ContextMenu and HoverCard systems have no source or rendered instance. Tooltip and NavigationMenu wrappers have no active product callers. Dropdown submenu content has no current caller. These inactive families are recorded as not applicable, not as runtime passes. Dialogs and mobile navigation Sheets are non-anchored/edge-attached surfaces and remain outside the anchored-popup clearance assertions.
- Additional corner stress coverage opened the Account menu at all four viewport corners in both themes at 1440×900, 768×1024, 390×844, and 320×740: **32 measured placements**. Two more placements checked DPR 2 and 125% `visualViewport` scale, for **34 account-menu stress placements**. A dedicated 390×560 mobile task-editor check scrolled the nested dialog to its lower boundary (`scrollTop=186/186`) before opening the Due Date calendar. The popup resolved above its trigger with 32/116/146/185.72px visible-edge clearance and a 4.13px anchor gap. All were opened through pointer interaction after positioning settled; tests asserted viewport edges, resolved side, trigger separation, computed surface styles, and Escape dismissal. Screenshots were captured at every corner and scale placement, plus the nested-scroll case.
- Local verification: `npm run lint`, `npm run typecheck`, `npm run validate:messages` (417 keys), and static `npm run build` (29 routes) **PASS**. The prior full local Playwright run passed 29 tests; after adding the nested-scroll case, the targeted live regression passed, and GitHub Actions passed all **30 browser tests** on both the nested-scroll test commit and the final shared-offset commit. The skill validator **PASS** (31 required files, 48 evaluation cases, 53-line `SKILL.md`). Skill commit `4003e94` is preserved locally; the skill repository has no configured remote, so it could not be pushed.
- Deployment: implementation commit [`cafeb52`](https://github.com/NhanAZ/modern-web-engineering-demo/commit/cafeb52eb02b130ad41dcff3ab5d33d07c9fd84b) deployed successfully in [run 48430407071](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48430407071). Regression-only commit [`04b2c22`](https://github.com/NhanAZ/modern-web-engineering-demo/commit/04b2c224de96577f1ba082b69cfd4500989fef4b) passed full CI and Pages deployment in [run 48432183665](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48432183665). The shared-offset follow-up [`2c9ad74`](https://github.com/NhanAZ/modern-web-engineering-demo/commit/2c9ad741ab57e04681c7617f3ed5dde749f72e10) passed all 30 browser tests and deployed in [run 48433234929](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48433234929), head SHA `2c9ad741ab57e04681c7617f3ed5dde749f72e10`. Locale validation, lint, type-check, static build, E2E, and Pages deployment succeeded; the public URL returned HTTP 200.
- Production verification: all **7/7 account-corner, DPR, visual-viewport-scale, and nested-scroll tests passed** against the deployed `2c9ad74` revision. Measured corner clearances were at least 13px on constrained horizontal edges and 16px where room permitted; trigger gaps were 4px. The 125% visual viewport test measured 13/510/883/52px. The nested mobile dialog scrolled `186/186`; its calendar resolved above the trigger with 32/116/146/185.72px viewport clearance and a 4.13px trigger gap. All **5/5 route-matrix tests passed** against the same final production revision: English light desktop (36 Select, 65 DropdownMenu, 2 Popover), English dark mobile (36/44/2), Vietnamese light mobile (36/44/2), Vietnamese dark desktop (36/65/2), and English UK light tablet (36/41/2). This covered 449 active Select, DropdownMenu, and Popover openings. Popup bounds, resolved side, surface styles, and trigger separation were measured for every active instance.
- Visual review: directly inspected production screenshots of the dark desktop bottom-left collision, the light mobile bottom-right placement, the DPR 2 and 125% scale cases, and the nested-scroll calendar in the task editor. Shadows and borders remain visible; popups stay separated from viewport edges and triggers; no edge clipping was visible. The Playwright captures remain locally available under `test-results/overlay-clearance/`; these artifacts are ignored by Git and are not part of the deployed site.
- Not verified / not applicable: Chromium browser-chrome zoom was not changed; CDP visual viewport scale 1.25 and DPR 2 were checked instead. Cross-browser geometry beyond Chromium remains **NOT VERIFIED**. Mobile safe-area insets are not applicable to this app's current viewport configuration (`viewport-fit=cover` is absent). ContextMenu, HoverCard, active Tooltips, and nested submenu positioning have no product call sites. Safe-area-specific and browser-chrome zoom behavior remains **NOT VERIFIED**.
