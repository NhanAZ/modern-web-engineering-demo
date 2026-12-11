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
