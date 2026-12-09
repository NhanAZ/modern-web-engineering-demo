# Daymark Functional Specification

## Product purpose and audience

Daymark is a frontend-only workspace for small product teams coordinating projects, tasks, and team preferences. The demo should let a visitor understand the workspace from a public landing page, then explore realistic project and task workflows without a server account.

Primary users are product leads, designers, engineers, and researchers who need a shared view of work, ownership, status, and near-term priorities.

## Product constraints

- Keep the existing static-first Next.js App Router deployment and GitHub Pages repository path.
- No backend, database, server actions, API routes, payment service, email service, or external runtime dependency.
- Keep all sample records synthetic and editable in the browser.
- Persist workspace records, profile/settings preferences, language, and theme in browser storage where appropriate.
- Authentication screens are explicitly a local interaction preview. Never transmit or persist entered credentials.
- All user-facing content must be available in English and Vietnamese. Persist the selected language. Format dates and numbers for the active locale where relevant.
- Keep System, Light, and Dark appearance preferences, with System following the operating system.
- Keep the development UI showcase unavailable from the production static export.

## Routes and user-facing capabilities

### `/`

- Explain what Daymark is and who it helps.
- Provide working navigation to the workspace, sign-in, and sign-up previews.
- Present product capabilities, illustrative pricing, FAQ content, and a clear workspace call to action.
- Clearly disclose that pricing is illustrative and no payment is processed.
- Provide a language and appearance preference entry point that is available consistently with the rest of the product.

### `/dashboard/`

- Summarize workspace activity and project/task metrics from the current browser data.
- Show project progress, upcoming tasks, recent activity, and a data-backed trend visualization.
- Expose useful navigation and quick actions, including creating a task.
- Do not present static decoration as live data or claim that the demo syncs with a server.

### `/projects/`

- List projects with name, description, lead, members, status, progress, and due date.
- Search project content, filter by status, choose a sort order, and paginate results.
- Create projects with validated fields.
- Select visible rows, select all applicable rows, and delete selected projects after confirmation.
- Preserve stable project identifiers and persist edits to browser storage.
- Expose an empty state with a way to recover or create a project.

### `/tasks/`

- Offer list and Kanban views, including the configured default view.
- Search tasks, filter by status and priority, sort results, paginate, and select rows for bulk deletion.
- Create and edit tasks with title, description, project, assignee, status, priority, and due date.
- Open task details, change task status, and delete one or many tasks after confirmation.
- Move tasks between Kanban columns by pointer drag-and-drop and provide an accessible non-drag alternative.
- Persist task changes to browser storage and show accurate empty, validation, and operation feedback states.

### `/settings/`

- Provide Profile, Preferences, and Notifications sections.
- Edit and validate name, email, and role; persist valid changes.
- Configure time zone, default task view, density preference, locale/language, and notification preferences.
- Provide System, Light, and Dark theme choices with immediate preview and persisted preference.
- Save changes with clear feedback and reset preferences after confirmation.
- A reset restores product defaults, including the System theme and default language.

### `/sign-in/`, `/sign-up/`, `/forgot-password/`

- Provide local, validated forms for the corresponding preview flow.
- Include password visibility toggles where a password field is present.
- Provide links between authentication routes and into the demo workspace.
- A successful sign-in preview navigates into the workspace without submitting data.
- Password reset explicitly states that no email is sent. Sign-up must likewise disclose that no account is created.
- Keep credentials out of local storage, URLs, analytics, and network requests.

### `/dev/ui/`

- Show production components and useful interaction states for local development review.
- This route must not exist in the production static export.

## Shared workspace behavior

- Shared navigation gives access to Dashboard, Projects, Tasks, and Settings.
- The command palette opens using the visible search control and `Ctrl/Cmd+K`, supports searching workspace destinations/actions, and navigates to the selected result.
- The global create-task shortcut remains available and must not hijack typing in editable fields.
- Notifications and account menus open, close by Escape/outside interaction, and disclose which actions are simulated.
- Mobile navigation opens and closes, supports route selection, and returns to the selected route.
- All internal routes must work on direct load and refresh under the GitHub Pages base path.

## Data model and initial sample

- `Project`: id, name, description, lead, status, progress, due date, and members.
- `Task`: id, title, project, status, priority, assignee, initials, due date, description, and labels.
- Project statuses: On track, At risk, Complete.
- Task statuses: Backlog, In progress, In review, Done.
- Priorities: Low, Medium, High.
- Keep the existing synthetic project/task fixtures and team activity recognizable unless a data correctness issue requires repair.
- Dashboard summaries must derive from current workspace state where the displayed metric represents editable data. Clearly identified activity fixtures may remain illustrative.

## Functional parity and acceptance criteria

1. Every listed route loads directly and survives refresh in a static preview with the repository base path.
2. Existing Playwright coverage for landing, route loading, theme persistence, command-palette navigation, notifications, project search/filter/sort/create/bulk-delete, task create/detail/edit/delete/drag move, settings validation/save/reset, auth preview, and mobile navigation continues to pass or is updated to assert equivalent user-visible behavior.
3. English and Vietnamese are complete across primary navigation, landing, workspace pages, forms, validation, controls, menus, overlays, empty/error/success messages, and accessibility labels. The chosen language persists across routes and reloads.
4. System/Light/Dark selection persists across routes and reloads; System follows OS preference changes.
5. Project/task/profile/preferences changes persist locally and are resettable where a reset flow exists.
6. Authentication inputs never leave the page and are never stored.
7. Primary visible controls perform their advertised action or clearly identify a simulated preview action.
8. There is no production route for `/dev/ui/`.
9. No existing business workflow is removed to make the new presentation easier to implement.

## Existing behavior checks used as the parity baseline

- Landing copy and responsive navigation.
- Direct route loading and reload behavior.
- Theme menu persistence, notifications dismissal, and command-palette navigation.
- Project search/filter/sort/create/select/delete.
- Task create/date selection/search/list-board switching/drag move/detail/edit/delete.
- Settings field validation, notification switch, theme selection, density control, save, and reset.
- Authentication validation, password visibility, simulated navigation, no external requests, and no credential persistence.
- Tablet/mobile workspace overflow and mobile navigation.

## Out of scope

- Real accounts, authentication, authorization, multi-user sync, or workspace collaboration.
- Persisting data across browsers or devices.
- Payment processing, transactional email, or external integrations.
- Claiming server sync, real-time presence, or production analytics.
- Changing the Daymark product's business rules or adding backend services.
