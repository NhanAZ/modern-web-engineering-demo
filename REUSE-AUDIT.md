# Daymark Upstream Reuse Audit

**Mode:** AUDIT (read-only)

**Date:** 2026-12-11

**Scope:** Existing Daymark demo routes, shared UI foundation, and representative product compositions. This audit does not authorize a redesign or component migration.

## Discovery evidence

- Project configuration: `components.json` declares `radix-nova`, neutral CSS variables, Lucide, and the existing `@/components/ui` aliases. `npx shadcn info --json` (shadcn CLI 4.24.1) resolves the installed primitive base as Radix, with Next.js 16.5.1, React 19.3.1, and Tailwind CSS 4.3.3. Keep the existing base; the Base UI default preset for new projects is not a migration instruction.
- Route inventory: landing, dashboard, projects, tasks, settings, sign-in, sign-up, forgot-password, and development UI showcase, with localized route wrappers. Shared compositions include the public/auth shells, application shell, dashboard metrics/progress, project and task tables, task Kanban, task create/edit dialog, task-detail sheet, and settings forms.
- Installed components were checked against real imports, not inferred from the package list. Product screens use shadcn Button, Input, Select, DropdownMenu, Dialog/AlertDialog, Sheet, Popover, Command, Calendar, Checkbox, Table, Tabs, RadioGroup, Switch, Slider, and the shared Avatar/Badge/Progress compositions. `/dev/ui` renders production components.
- Official discovery performed with `npx shadcn docs field table chart`, `npx shadcn search '@shadcn' -q dashboard -l 8 --json`, `npx shadcn view '@shadcn/dashboard-01'`, `npx shadcn add field --dry-run`, and same-base Table `--dry-run`/`--diff` review. The CLI component API is checked against the [official shadcn Skill](https://ui.shadcn.com/docs/skills), [CLI documentation](https://ui.shadcn.com/docs/cli), and [registry documentation](https://ui.shadcn.com/docs/registry).

## Material decisions

| Current pattern | Official candidate and compatibility | Decision | Reason |
| --- | --- | --- | --- |
| `radix-nova` component source and Radix primitives | CLI `info` confirms the config and installed source agree. The default Base UI preset is for new projects. | **KEEP CUSTOM** | Preserve the working primitive base and local visual extensions. No migration was requested or needed for this audit. |
| Project and task data tables composed from shadcn Table primitives | [Official Radix Table](https://ui.shadcn.com/docs/components/radix/table), same-base CLI comparison. | **COMPOSE** | Existing data-specific columns, selection, row actions, paging, and localized labels are product behavior. The local `edgeInset="surface"` contract is absent upstream; the reviewed upstream diff would remove that prop and the row border token. Retain the extension unless its owning behavior is deliberately changed and revalidated. |
| Assignee search and due-date selection in task editor | [Command](https://ui.shadcn.com/docs/components/radix/command), [Popover](https://ui.shadcn.com/docs/components/radix/popover), [Calendar](https://ui.shadcn.com/docs/components/radix/calendar). CLI docs resolve to the configured Radix base. | **COMPOSE** | The existing Popover + Command and Popover + Calendar compositions already implement the product flows; no parallel picker package or custom overlay is warranted. |
| Dashboard shell and summaries | Official [`dashboard-01` registry block](https://ui.shadcn.com/blocks) was found and inspected with `view`. It includes a generic app shell, charts, table, and sample data, and declares `@dnd-kit/*`, `@tanstack/react-table`, and `zod` dependencies. | **KEEP CUSTOM / COMPOSE** | Daymark already has its own shell, domain metrics, routes, and data views. The block would add unrelated sample structure and dependencies. Reuse individual compatible primitives only when changing a specific feature. |
| Dashboard progress visualizations | [Official shadcn Charts](https://ui.shadcn.com/charts) are Recharts-based. Daymark currently presents simple project progress and work-status summaries; `recharts` is not a project dependency. | **KEEP CUSTOM** | Existing progress visuals are proportionate to the data and task. No chart interaction or analytical visualization requirement justifies a chart dependency. Reassess if that requirement changes. |
| Forms use shared `Label`, `Input`, and a consistent `.field` composition | Official [Radix Field](https://ui.shadcn.com/docs/components/radix/field); CLI dry-run reports `field.tsx` as a new file and existing Label/Separator as identical. | **ADOPT candidate on a future form-scoped change** | Field may provide useful grouping and validation semantics. This audit does not migrate forms; first compare its official API and actual form coverage against current requirements. |
| Kanban task movement | Dashboard block includes DnD packages, while Daymark has domain-specific task movement using its existing task state and native interactions. | **KEEP CUSTOM** | A dashboard block is not a Kanban primitive. Avoid adding DnD libraries until product behavior, pointer/keyboard requirements, and base compositions are evaluated for a scoped change. |
| UI preview | `/dev/ui` composes production components from `src/components/ui`. | **REUSE** | Keep the existing lab as the component comparison surface; do not introduce a second showcase implementation. |

## Reconciliation and limitations

The in-scope inventory maps to existing routes and shared compositions. No application source, dependency, design token, or preset was changed. The official dashboard block and chart patterns were inspected and intentionally not installed. The Field component remains a future candidate, not an unverified adoption.

This is a source/configuration and CLI-based reuse audit, not a new visual QA pass. It does not assert that current UI components pass their existing browser quality gates. No production behavior or deployed revision was changed or reverified for this read-only audit.

## Authorized implementation reassessment

**Date:** 2026-12-11
**Scope:** Compare the same-base `dashboard-01` block and its reusable parts with Daymark's Tasks page, application shell, tables, pagination, and authentication flows. Preserve the original read-only audit above as the historical baseline.

### Why the earlier audit missed reuse

The prior decision evaluated `dashboard-01` as one package: its sample dashboard, chart, sortable/editable/reorderable table, and full dependency set were considered together. That correctly rejected a wholesale install, but it ended the search before independently checking the block's shell and discovering `sidebar-01`. The repository already contained the official `Sidebar` component, but the app still built desktop navigation as a custom `<aside>` and mobile navigation as a separate Sheet. The former reconciliation only asked whether a block was relevant; it did not require a part-by-part decision or verify installed compositions were actually used.

Modern Web Engineering now requires block-area discovery and the order **Blocks → Compositions → Components → Primitives → Custom**, with explicit partial-adoption review. The reuse evaluation names `dashboard-01`, `sidebar-01`, and `login-01` separately; validator mutations now fail when the product-area search guidance or an independently compared block candidate is removed. The same-base configured source remains `radix-nova`/Radix. The default Base UI preset is not a migration requirement.

### Part-by-part comparison and decision

| Product area | Official candidate/source and comparison | Decision and evidence |
| --- | --- | --- |
| App shell and responsive navigation | [`sidebar-01`](https://ui.shadcn.com/blocks/sidebar) uses the same-base `SidebarProvider`, grouped `SidebarMenu` composition, `SidebarInset`, and `SidebarTrigger`. Daymark had those installed components but duplicated the rail and mobile Sheet. | **ADOPT / ADAPT.** `AppShell` now uses the official Sidebar composition for desktop and mobile, including grouped localized routes, active state, the shared top bar/inset, account and appearance actions, and the mobile close affordance. The data and brand layer remain Daymark-specific. No package was added. Browser tests verify focus restoration, navigation, inset, scroll ownership, English/Vietnamese, themes, and 390/768/1440 px layouts. |
| Dashboard-01 shell, cards, chart, and sample data | [`dashboard-01`](https://ui.shadcn.com/blocks) was inspected through the official CLI source and rendered preview. Its sample dashboard includes features and dependencies for charts, validation, table state, and row reordering. | **PARTIAL ADOPT.** Reuse its upstream sidebar composition through `sidebar-01`; retain Daymark's task/project summaries and progress visuals. Do not copy sample data, reorder/edit interactions, or add chart/table dependencies without product requirements. |
| Projects and Tasks tables | [Official Table](https://ui.shadcn.com/docs/components/radix/table) and [Data Table guide](https://ui.shadcn.com/docs/components/radix/data-table) were compared with Daymark's actual project/task columns, selection, row actions, filters, sorting, board/list modes, and bilingual labels. The official guide supports composing tailored tables from shadcn primitives when behavior is product-specific. | **KEEP TAILORED / COMPOSE.** Retain the existing shadcn Table-based domain tables and their state. The generic dashboard table's row editing/reordering and TanStack state add behavior that these compact demo tables do not need. Continue to test their existing responsive/selection behavior rather than replacing them with sample data. |
| Pagination | The official [Pagination component](https://ui.shadcn.com/docs/components/radix/pagination) is already installed and shares the configured Radix base. Daymark had its own next/previous/page handlers. | **COMPOSE.** Projects and Tasks now wrap their existing controlled page actions in official `Pagination`, `PaginationContent`, and `PaginationItem`; existing labels, page state, and localization remain. No dependency was added. |
| Authentication | [`login-01`](https://ui.shadcn.com/blocks/login) was inspected at source and preview level. Its Card/Field structure is reusable, but its generic one-form content and `href="#"` links do not represent Daymark's three simulated flows. | **KEEP FLOW / REUSE EXISTING COMPONENTS.** Keep the shared sign-in, sign-up, and forgot-password screen, explicit demo disclosure, localized validation, password visibility, confirmation state, and navigation. Do not import a sample login screen or fake provider actions. Revisit the official Field composition during a form-specific change if it proves better error association or reduces repeated markup. |

### Implementation and validation evidence

- **Foundation correction:** The new Sidebar composition exposed missing Tailwind v4 `@theme inline` registrations for `sidebar-primary`, `sidebar-accent`, `sidebar-border`, and `sidebar-ring` roles. Daymark already defined a neutral `--sidebar-border`, but the `border-sidebar-border` utility fell back to the generic border because the alias was not registered. Restore all six official `--color-sidebar-*` aliases and map primary/accent/ring to Daymark's existing semantic tokens. Keep the dedicated sidebar border token. The dev component lab checks the rendered border utility and mobile footer against that variable in Light and Dark. This follows the official [shadcn theme token contract](https://ui.shadcn.com/docs/theming).
- **Visual artifacts:** before baseline at [Tasks desktop 1440×900](screenshots/reuse-audit/daymark-tasks-before-desktop-1440x900.png); after desktop at [Tasks desktop 1440×900](screenshots/reuse-audit/daymark-tasks-after-desktop-1440x900.png); after at [mobile with Sidebar open, 390×844](screenshots/reuse-audit/daymark-tasks-after-mobile-sidebar-open-390x844.png). The upstream preview was reviewed from the linked official block pages; upstream sample screenshots were not copied into the repository. The Daymark screenshots were directly reviewed for content hierarchy, task-specific controls, shell insets, active row clearance, and retained footer actions.
- **Browser checks:** `npm run test:foundation` — 5 passed; `npm run test:showcase` — 6 passed; targeted sidebar/dialog/overlay/settings Playwright suite — 45 passed; final app regression subset — 3 passed; `tests/upstream-pagination.spec.ts` — 1 passed across Projects and Tasks. Coverage includes search/filter/create/select/delete/pagination, mobile sidebar navigation, hydration CLS, production components/compositions, keyboard/pointer behavior, theme/locale variants, responsive inset geometry, and dialog scroll containment. The mobile sidebar screenshot is captured after the open transition settles.
- **Skill checks:** `python -m unittest discover -s tests -p "test_validate_skill.py"` — 19 passed; `python scripts/validate_skill.py` — passed (39 required files, 63 quality evaluations, 12 orchestration evaluations; `SKILL.md` 37 lines).
- **Technical/build checks:** After restoring the token aliases, `npm run lint`, `npm run typecheck`, `npm run validate:messages`, `npm run build`, `npm run test:preview-contract`, and `npm run test:lighthouse-contract` passed. The static export generated 29 routes. Lighthouse CI results and deployment status are recorded only after their actual runs; this report does not infer production status from the local preview.

### Performance evidence

The existing Lighthouse CI configuration was run against the production export: three runs per route, eight routes, Lighthouse 13.8.0, Chrome for Testing 159.0.8154.6. Desktop used the 1350×940 preset; Mobile used 412×823 at DPR 1.75. This is lab evidence, not PSI or CrUX field data.

| Mobile route | Before Performance | After Performance | After LCP | After CLS | After TBT | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Landing (EN) | 99 | 100 | 1.11 s | 0 | 80 ms | PASS |
| Dashboard (EN) | 75 | 98 | 1.21 s | 0 | 160 ms | PASS |
| Projects (EN) | 73 | 97 | 1.20 s | 0 | 210 ms | FAIL: TBT > 200 ms |
| Tasks (EN) | 72 | 95 | 1.21 s | 0 | 240 ms | FAIL: TBT > 200 ms |
| Settings (EN) | 72 | 97 | 1.20 s | 0 | 190 ms | PASS |
| Sign-in (EN) | 100 | 100 | 1.11 s | 0 | 70 ms | PASS |
| Projects (VI) | 61 | 96 | 1.20 s | 0 | 230 ms | FAIL: TBT > 200 ms |
| Settings (en-GB) | 72 | 97 | 1.21 s | 0 | 210 ms | FAIL: TBT > 200 ms |

Before the responsive fix, Lighthouse reported CLS 1.0 on workspace routes and 3.70 s LCP on Vietnamese Projects. A real browser `PerformanceObserver` regression also measured the mobile shell layout shift at 0.974 on the old export. The root cause was the Sidebar's server snapshot rendering the desktop rail at mobile width before the responsive hook switched to its portal Sheet. A CSS media rule now hides that desktop branch before hydration; the regression passes and post-fix Lighthouse CLS is 0 on all eight routes. Mobile category scores after the fix were 100 for Accessibility, Best Practices, and SEO on all routes; Performance ranged 95–100. Desktop medians were 100 for all four categories on all routes, with CLS 0, LCP 0.28–0.32 s, and TBT 0 ms.

**Performance remains partially unverified/failed:** four mobile routes exceed the existing TBT limit by 10–40 ms despite meeting the 95 Performance floor and LCP/CLS guardrails. The report does not call the overall Mobile Lighthouse gate PASS. Local Lighthouse provides no field data; no post-deployment PSI/CrUX report was run in this task.

### Remaining boundaries

The demo continues to use static local data and simulated authentication; the audit does not add a backend or turn simulated actions into real services. Visual screenshots document a shell/navigation change, not a redesign of the Tasks data view. The full `dashboard-01` table, chart, drag-reorder, and validation feature set remains unadopted because it does not provide demonstrated product value for these routes.

### Latest production verification (2026-12-11)

The earlier TBT failures above describe the initial pre-deployment Lighthouse run and are superseded by the final three-run CI results below. They remain as historical before/after evidence for the earlier responsive fix.

- **Deployment:** GitHub Pages run [`48768936660`](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48768936660) succeeded for report/evidence commit `61ae5cb0952a95aa780b1dd7fdedad11712da5a8`, whose application source is `9506fb63d26d820c596fccddf57426028f5fcc8d`. The public URL is <https://nhanaz.github.io/modern-web-engineering-demo/>.
- **Production browser checks:** 25 Playwright tests passed directly against the deployed application source revision. After the report/evidence deployment, two more direct production checks passed for canonical branding/favicon and mobile navigation. The report-only revision changed no application source.
- **Full static-export browser suite:** 143 passed and 6 development-showcase-only cases were skipped in production E2E. The separate development showcase suite passed all 6 cases. The CI modal scroll-lock suite passed 54 cases.
- **Latest Lighthouse CI (run `48768936660`):** three runs per route across eight routes; Lighthouse 13.8.0, Chrome 158; Mobile 412×823 and Desktop 1350×940. Desktop medians were 100 for all four categories on every route. Mobile Accessibility, Best Practices, and SEO medians were 100 on every route; Performance was 100 on four routes and 99 on Projects, Tasks, Settings, and `en-gb` Settings. Thus every route cleared the 95 Performance regression floor, while the 100 optimization target was not met on those four mobile routes. Mobile LCP ranged 1.05–1.21 s, CLS was 0, and TBT ranged 0.02–0.13 s. Desktop LCP ranged 0.28–0.33 s, CLS and TBT were 0. Applicable `agent-accessibility-tree` checks passed 3/3 per route; other Agentic Browsing audits were not applicable.
- **Field data:** PSI and CrUX data were unavailable and were not inferred from Lighthouse lab runs.
- **Visual evidence:** Before/after Tasks captures and the reviewed post-deployment mobile Sidebar capture (`screenshots/reuse-audit/daymark-production-mobile-sidebar-open-390x844.png`) are in `screenshots/reuse-audit/`. The desktop Tasks page keeps its product-specific data composition while the shared shell uses the official Sidebar composition.
