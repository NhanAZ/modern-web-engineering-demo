# Daymark Demo Engineering Notes

## Product and architecture

- This is a static-first Next.js App Router demo deployed to GitHub Pages. Preserve `output: "export"`, the repository `basePath`, direct route loads, and refresh behavior.
- Use TypeScript, Tailwind CSS v4, shadcn/ui source components on the existing Radix primitives, Geist, Lucide, native CSS, and Motion only if a complex interaction requires it. Do not add overlapping UI, icon, or animation systems.
- The product supports English and Vietnamese (plus the existing British English locale). Keep UI copy, validation, accessibility labels, date formatting, and overlay content localized. Keep source and technical documentation in English.
- This demo contains frontend-only sample data; authentication inputs are never submitted or persisted. Mark simulated account, email, invite, and payment behavior clearly.
- Shared workspace state belongs in `src/components/providers.tsx`; task and project fixtures belong in `src/lib/data.ts`.
- Do not add server actions, API routes, runtime-only Next.js features, secrets, or external services.

## Design and components

- `DESIGN.md` is the visual source of truth. Use semantic CSS variables from `src/app/globals.css` and fix shared component source when a common visual defect appears.
- Build on the generated components in `src/components/ui/`. Inspect popup positioning, focus, hover, selected, disabled, loading, empty, and error states in the browser.
- Preserve System, Light, and Dark themes, reduced-motion support, keyboard operation, and responsive behavior. Keep English and Vietnamese routes under the repository base path.
- `/dev/ui/` is for development review only and must remain unavailable in production.

## Validation

- Run `npm run lint`, `npm run typecheck`, and `npm run build` after implementation changes.
- Run `npm run test:e2e` against the exported build with the repository base path. Review the Playwright screenshots in `screenshots/` rather than treating capture as visual review.
- Run `npm run test:foundation` against the development-only `/dev/ui/` lab before changing shared shadcn foundations. It exercises the actual production components and compositions; the lab route remains unavailable in production.
- Keep GitHub Actions permissions minimal and pin every action to a reviewed full commit SHA.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
