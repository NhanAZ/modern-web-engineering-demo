# Daymark Rebuild Report

## Delivery

- Live URL: https://nhanaz.github.io/modern-web-engineering-demo/
- Source repository: https://github.com/NhanAZ/modern-web-engineering-demo
- Workspace location: `examples/demo/`
- Execution mode: REBUILD
- Previous frontend baseline: tag `daymark-pre-rebuild-2026-12-10`, commit `5a780020a1c4b059afe25b32803fdca8ced68c09`
- Skill source: the updated local `modern-web-engineering` working tree based on commit `4dc93fad06bcbdb1067c46e697737931e7ef03f8`; that tree had uncommitted skill changes at execution time. The skill was not modified during this rebuild.
- External skills used: None. No optional external design skill was installed or loaded.
- Deployment target: the existing GitHub Pages workflow and repository; no other site or workflow was changed.

## Rebuilt screens

- `/`: product landing page and workspace entry point.
- `/dashboard/`: workspace overview, metrics, progress, activity, and upcoming work.
- `/projects/`: searchable, filterable, sortable, paginated project table and project actions.
- `/tasks/`: task list and Kanban board with create, edit, details, move, and delete flows.
- `/settings/`: profile, preferences, notifications, appearance, theme, density, and reset flows.
- `/sign-in/`, `/sign-up/`, `/forgot-password/`: simulated authentication screens with validation; credentials are not sent or stored.
- `/vi/` and `/vi/{dashboard,projects,tasks,settings,sign-in,sign-up,forgot-password}/`: Vietnamese routes.
- `/en-gb/` and `/en-gb/{dashboard,projects,tasks,settings,sign-in,sign-up,forgot-password}/`: English (UK) routes.
- `/dev/ui/`: development-only component showcase; excluded from the production export.

The original unprefixed English routes remain available. Project, task, settings, and theme data remain in browser local storage; no backend or real authentication was added.

## Component coverage

The rebuilt product uses the existing shadcn/ui component system and its installed Radix primitives, with production components in real flows: buttons and icon buttons, inputs and textarea, Select, Popover + Command combobox, dropdown menus, command palette, checkboxes, radio groups, switches, slider, tabs, accordion, dialog, alert dialog, sheet, popover, tooltip, toast, badges, avatars, breadcrumbs, responsive sidebar, data table, pagination, calendar/date picker, charts, progress, skeleton, spinner, and loading/empty/error states.

## Validation

- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- Static production export with `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo npm run build`: **PASS**; original routes and generated English (UK)/Vietnamese routes were exported.
- `npm run test:e2e` with the Pages base path: **PASS**, 9 Playwright scenarios (23.3 seconds) covering route loads/refresh, localization, themes, search/filter/sort/pagination, project and task CRUD, Kanban drag, settings, simulated authentication, and responsive navigation.
- Task board drag scenario rerun after correcting the test pointer origin: **PASS**.
- Browser review of exported app: **PASS** for desktop and mobile landing, light and dark dashboard, Vietnamese dark dashboard, projects, Kanban, dark settings, sign-in, and forgot-password screenshots; screenshots were opened and visually inspected.
- Additional live browser interaction review: **PASS** for direct route navigation, Light/Dark theme token changes, task creation dialog, date picker, and Projects navigation.
- CTA semantic color and portal theme consistency assertions: **PASS**.
- Browser console and same-origin network errors in tested flows: **none observed**.
- Cross-browser behavior beyond Chromium, full WCAG 2.2 AA conformance, field Core Web Vitals, and formal Lighthouse scoring: **NOT VERIFIED**.

## Screenshots

- [Landing — desktop](./screenshots/landing-desktop.png)
- [Landing — mobile](./screenshots/landing-mobile.png)
- [Dashboard — light](./screenshots/dashboard-light.png)
- [Dashboard — dark](./screenshots/dashboard-dark.png)
- [Dashboard — Vietnamese, dark](./screenshots/dashboard-vietnamese-dark.png)
- [Projects](./screenshots/projects.png)
- [Tasks — Kanban](./screenshots/tasks-board.png)
- [Settings — dark](./screenshots/settings-dark.png)
- [Sign in](./screenshots/sign-in.png)
- [Forgot password](./screenshots/forgot-password.png)

## Deployment status

- GitHub Actions deployment: **PASS** ([run 48368098738](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48368098738)) for rebuild commit `2714b026c843629d7da878f4d777f8e610e00116`.
- Production browser verification: **PASS** at the live URL. Opened the English landing page, loaded `/vi/dashboard/` directly (`lang=vi-VN`), switched to Dark, opened the localized task dialog, and navigated client-side to `/vi/projects/` while preserving locale.
- Previous frontend remains recoverable at tag `daymark-pre-rebuild-2026-12-10`.

