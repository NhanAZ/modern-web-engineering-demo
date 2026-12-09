# Daymark Demo Report

## Delivery

- Live URL: https://nhanaz.github.io/modern-web-engineering-demo/
- Source repository: https://github.com/NhanAZ/modern-web-engineering-demo
- Workspace location: `examples/demo/`
- Skill baseline commit: `4dc93fad06bcbdb1067c46e697737931e7ef03f8`
- Execution mode: CREATE
- External design skills: None. The demo was built from the local `modern-web-engineering` skill without installing or copying the listed design skills.
- Other host skill used: `github-actions-hardening`, for the deployment workflow's pinned actions and least-privilege permissions only.

## Screens

- `/`: landing page, product preview, feature overview, illustrative plan, FAQ, and call to action.
- `/dashboard/`: workspace metrics, momentum chart, projects, upcoming tasks, and activity.
- `/projects/`: searchable, filterable, sortable, paginated project table with create, selection, and confirmed delete flows.
- `/tasks/`: searchable task list and Kanban board, with task details, assignment, date selection, create, edit, move, and confirmed delete flows.
- `/settings/`: profile, preference, and notification tabs; validation, theme, density, locale, saved defaults, and reset.
- `/sign-in/`, `/sign-up/`, `/forgot-password/`: simulated authentication screens; credentials are not sent or saved.
- `/dev/ui/`: development-only showcase of shared production components; it renders a not-found page in the static production export.

## Components in product flows and development showcase

Buttons and icon buttons, inputs and textarea, Select, Popover + Command combobox, dropdown menus, command palette, checkboxes, radio groups, switches, slider, tabs, accordion, dialog, alert dialog, sheet, popover, tooltip, toast, badges, avatars, breadcrumbs, responsive sidebar, data table, pagination, calendar/date picker, SVG chart, progress, skeleton, spinner, and loading/empty/error states.

## Validation

- Production static export: **PASS** (`next build`, Next.js 16.5.1); application routes were prerendered and the GitHub Pages base path was present in HTML asset references.
- Lint: **PASS** (`npm run lint`).
- Type check: **PASS** (`npm run typecheck`).
- Dependency audit: **PASS** at install time; npm reported zero vulnerabilities.
- Exported-site browser tests: **PASS**, 8 Playwright scenarios covering routes and refreshes, command palette, theme, project search/filter/sort/pagination/create/delete, task create/assignee/date/edit/drag/delete, settings validation and reset, simulated auth, and tablet/mobile navigation.
- Browser errors and same-origin HTTP error responses: **PASS** in tested flows.
- Component showcase: **PASS** in a local Next.js development server; screenshots captured and reviewed.
- GitHub Actions build and deployment: **PASS** ([run 48347061968](https://github.com/NhanAZ/modern-web-engineering-demo/actions/runs/48347061968)); GitHub Pages serves the exported application at the project URL.
- Production browser verification: **PASS**, all 8 Playwright scenarios against `https://nhanaz.github.io/modern-web-engineering-demo/`, including the project base-path landing route, direct routes and refreshes, interactive flows, theme changes, and responsive navigation.
- Browser console errors and same-origin HTTP errors: **None observed** in the production scenarios.
- Visual review: desktop and mobile landing pages, task board, dark settings, and forgot-password state were captured from the production browser run and reviewed.

## Screenshots

- [Landing — desktop](./screenshots/landing-desktop.png)
- [Landing — mobile](./screenshots/landing-mobile.png)
- [Dashboard — light](./screenshots/dashboard-light.png)
- [Dashboard — dark](./screenshots/dashboard-dark.png)
- [Projects](./screenshots/projects.png)
- [Tasks — Kanban](./screenshots/tasks-board.png)
- [Settings — dark](./screenshots/settings-dark.png)
- [Sign in](./screenshots/sign-in.png)
- [Forgot password](./screenshots/forgot-password.png)
- [Development component showcase](./screenshots/ui-showcase.png)

## Not verified

- Cross-browser behavior beyond Chromium was not tested.
- WCAG 2.2 AA conformance was not measured with a complete automated or manual audit.
- Screenshot captures were visually reviewed; cross-platform pixel-baseline regression was not run.
- Core Web Vitals field data and formal Lighthouse performance scores were not collected.
- Authentication, email delivery, billing, and persistence across devices are intentionally not implemented; workspace data is stored only in browser local storage.
