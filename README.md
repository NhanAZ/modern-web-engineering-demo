# Daymark Workspace Demo

Daymark is an interactive SaaS workspace demo for project and task management. It is a product-style evaluation of the `modern-web-engineering` Agent Skill, not a backend-connected service.

**Live demo:** [https://nhanaz.github.io/modern-web-engineering-demo/](https://nhanaz.github.io/modern-web-engineering-demo/)

## Stack

- Next.js 16 App Router with TypeScript and static export
- Tailwind CSS 4 and editable shadcn/ui components on Radix primitives
- Lucide icons, date-fns, Sonner toast, and Playwright Test
- Browser-local sample projects, tasks, settings, and theme preference
- GitHub Pages static hosting

## Run locally

Use Node.js 24.19.0 or a compatible Node.js 20.18+ runtime.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000/`. The local development preview includes `/dev/ui/`, which displays the same production components and is unavailable in production output.

To build the GitHub Pages version and preview it locally:

```bash
$env:NEXT_PUBLIC_BASE_PATH="/modern-web-engineering-demo"
npm run build
npm run preview
```

Open `http://localhost:4173/modern-web-engineering-demo/`. On macOS or Linux, prefix the build command with `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo`.

## Screens and interactions

- `/`: product landing page with product preview, feature story, illustrative pricing, FAQ, and workspace call to action
- `/dashboard/`: metrics, SVG momentum chart, project progress, upcoming tasks, and recent activity
- `/projects/`: searchable, sortable, filterable, paginated projects with selection, bulk deletion, and project creation
- `/tasks/`: searchable and filterable task list, task detail and editing, safe deletion, plus a draggable Kanban board
- `/settings/`: editable profile, saved preferences, System/Light/Dark theme, notification controls, and reset confirmation
- `/sign-in/`, `/sign-up/`, `/forgot-password/`: simulated forms with validation, password visibility, and explicit no-network messaging
- `/dev/ui/`: development-only showcase of production controls and interaction states

Task, project, settings, and theme changes remain in local storage on this device. There is no backend, real authentication, email delivery, or payment processing. Authentication input is never sent to a server or stored.

## Browser validation

Install the Chromium browser once with `npx playwright install chromium`. Build with the repository base path before running Playwright:

```bash
$env:NEXT_PUBLIC_BASE_PATH="/modern-web-engineering-demo"
npm run validate:messages
npm run test:foundation
npm run build
npm run test:e2e
```

The suite runs against a small static file preview server, including direct route loads and refresh behavior. Screenshots are saved under `screenshots/` for visual review.

## GitHub Pages

The `.github/workflows/pages.yml` workflow runs lint, type-check, production export, and Playwright checks, then publishes `out/` to GitHub Pages. It builds with `NEXT_PUBLIC_BASE_PATH=/modern-web-engineering-demo`. Update that value if the repository name changes. Enable **Settings → Pages → Build and deployment → GitHub Actions** in the repository.

See [`DEMO-REPORT.md`](./DEMO-REPORT.md) for the skill baseline SHA, validation results, screenshots, and limitations.

## License

This demo is released under the MIT License. Generated shadcn/ui components are local source based on the shadcn registry. The upstream project also uses the MIT License. See the license file for details.

See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for copied component source and dependency attributions.
