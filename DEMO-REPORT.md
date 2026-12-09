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

