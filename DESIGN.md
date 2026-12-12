# Daymark Design System

## Direction

Daymark is a calm workspace for small product teams. The interface gives tasks, ownership, and project progress clear structure without adding decorative chrome. Neutral is the visual baseline. Color appears where it carries status or meaning. The layout uses a persistent navigation rail and an open work surface so people can move between projects and tasks without losing their place.

## Official foundation

- shadcn/ui configuration: Radix Nova, Base Color Neutral, CSS variables, Lucide icons, Geist, default radius, subtle menu accent.
- Tailwind CSS v4 utilities map to semantic CSS variables in `src/app/globals.css`.
- Shared interactive controls come from the editable shadcn/ui source in `src/components/ui/`.
- Preserve the configured Radix primitive family for this existing project.

## Decision ownership

- This file owns product identity, content hierarchy, semantic intent, and composition constraints. It does not mirror runtime token values.
- `components.json` owns the installed shadcn style/base configuration. The current primitive imports and package versions remain the compatibility evidence.
- `src/app/globals.css` owns runtime semantic token values, their Tailwind `@theme inline` aliases, global layers, and named app composition styles.
- `src/components/ui/` owns shared component anatomy, variants, sizes, and primitive state styling. The current official shadcn documentation and same-base source are the upstream comparison point.
- `src/components/` owns product compositions. Shared layout and visual changes belong in the owning composition or shared component; `className` overrides at call sites are review candidates when they change component-owned padding, dimensions, color, type, border, or state.
- Official shadcn blocks are the first composition source to compare. `REUSE-AUDIT.md` records the existing partial-adoption decisions; preserve its accepted product-specific differences unless new evidence changes the decision.

Use semantic tokens and the shared component API in consumers. For exact resolved values, inspect the owning source and computed styles; do not copy those values into another table or create parallel aliases without a demonstrated need.

## Color roles

Runtime values are defined once in the `:root` and `.dark` semantic token blocks in `src/app/globals.css`, then mapped through `@theme inline`. Consumers use semantic tokens rather than literal colors. `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `border`, `input`, `ring`, sidebar roles, chart roles, and success/warning/info/danger roles retain their semantic meaning across themes. `control-track` maintains the non-text contrast contract for Slider, Progress, and unchecked Switch against its adjacent surface.

Semantic state tokens use restrained success, warning, information, and danger hues. Status badges always include text. Color is supplemental. Chart values use a neutral five-step ramp because the dashboard communicates counts rather than unrelated branded categories. Avoid assigning color based on project fixture metadata.

## Typography

- Font: self-hosted Geist variable from the official `geist` package. Verify Vietnamese glyph coverage in the browser.
- The implemented hierarchy is owned by Tailwind typography utilities and named rules in `src/app/globals.css`; avoid maintaining a second numeric scale here. Control labels must remain readable, and supporting copy must retain its intended contrast.
- Use tabular numerals for counts and percentages. Use normal casing except for user data and established labels.
- Vietnamese copy may wrap to another line. Do not clip labels to preserve an English-only width.

## Spacing, density, and layout

- Use Tailwind's spacing utilities for the base scale. Repeated app-specific values live in named properties in `src/app/globals.css`; use an existing token or shared composition before adding a literal.
- Content-first surfaces use the shared `.surface-content` composition and its `--surface-content-inset` token. Do not suppress a leading or trailing inset unless the adjacent composition supplies that clearance.
- DataTables inside surfaces with a toolbar/header and footer use the shared `Table` `edgeInset="surface"` composition. First and last cells in the header and body align with adjacent toolbar/footer content axes; interior cells retain normal density, and row separators continue to span the table. Standalone tables inside already-padded content keep their default cell inset. Mobile project rows retain their card inset.
- Anchored floating overlays use the shared positioning defaults from `src/lib/overlay-positioning.ts` and the shared Select/Dropdown/Popover wrappers. Preserve the primitive's viewport/clipping-ancestor collision handling. Full-screen dialogs, edge-attached sheets, and drawers are intentional boundary exceptions.
- Comparable list popups use a single shared content inset and row composition. Put the inset at one shared layer; group padding must not add a second inset. Scrollbar gutter is not content inset: transient popups use `auto`, so short and overflowing popups retain balanced logical insets.
- The responsive workspace rail, page content width, and viewport gutters are defined by the AppShell and the breakpoint rules in `src/app/globals.css`.
- Workspace header peers use the official Button size variants for labeled and icon-only controls. Filter bars and single-line forms use the shared compact Input, Select, and Button-based Combobox variants. Do not recreate shared control sizes with local height overrides. Multi-line fields and distinct action groups may differ when their purpose is clear.
- Slider and Progress tracks use `control-track`. Slider labels align to actual values and endpoint clearance; Switch tracks use the same theme-aware token. Exact part geometry is owned by the shared component source and named CSS variables.
- Keep dashboard metrics as one ruled strip. Do not wrap every number in a card.
- Desktop Dashboard sections use two row-aligned pairs: Project progress / Coming up, then Work by status / Recent activity. Keep each section at its natural height with `align-items: start`; do not stretch panels to equal heights. Stacked layouts follow the document order. Project progress rows use the shared comparison-track and trailing-status-column sizing in `src/app/globals.css` so tracks stay on one x-axis across English and Vietnamese.
- Use a border surface when it groups a real table, form, menu, preview, or interaction. Keep page sections and simple lists unboxed.
- Default density is balanced. Compact density reduces row spacing only. It does not shrink type or hit targets.

## Components and shape

- Base radius follows the configured shadcn radius scale in `src/app/globals.css`.
- Buttons, fields, menus, and dialog surfaces use the official Nova component composition and semantic tokens.
- Use Lucide icons at the owning component's size variant. Align icon centers optically with text.
- Use the shared component's icon-label gap. Icon-only buttons must have an accessible name and a visible focus state.
- For geometry-aligned controls, icon/frame, icon/control, text/control, and repeated-row centers should differ by no more than 1 CSS pixel. Keep inline and block padding symmetrical unless a documented component composition requires otherwise. Render SVGs as block/flex items inside icon frames so inline baseline space cannot shift their center. Record and visually review any intentional optical adjustment.
- Use status text rather than decorative badges. Use cards for task drag boundaries, not as wrappers around every dashboard section.
- Mobile projects become readable rows with the same selection and actions. The Kanban board scrolls horizontally within its surface.

## Scroll architecture

- Keep native scrolling for the document and bounded panels. Use the theme-aware semantic scrollbar tokens in `src/app/globals.css` over a transparent track. Preserve native wheel, touch, keyboard, and track behavior; forced-colors mode returns to system scrollbar colors.
- Scrollbar styling and gutter reservation are separate policies. The document uses a stable gutter to avoid width shifts when modal scroll locking toggles; nested owners default to `auto`. The Task Editor body is an explicit stable-gutter exception because Playwright verifies form control widths stay stable as the description grows. Reserve any other nested gutter only for a named owner with the same measured short-to-overflow benefit. Scroll containers inherit the same theme-aware colors. Do not hide scrollbars or replace all native scrolling with ScrollArea.
- Projects and task table wrappers delegate horizontal overflow to shadcn `Table`'s `[data-slot="table-container"]`; wrappers must not add a second scroll owner. The Kanban viewport owns horizontal board scrolling; settings tabs own horizontal overflow only at narrow widths. The document owns ordinary page scrolling.
- Bounded form dialogs and task detail sheets keep their header and action footer visible while `DialogBody` or `SheetBody` owns vertical scrolling. `SheetBody` aligns its content inset with `SheetHeader` and `SheetFooter`; opt out only for an intentional full-bleed section with its own inner inset. `DialogBody` reserves visual clearance so focus rings do not clip at the scrollport edge; the Task Editor reserves its measured native gutter so field widths do not shift when content overflows. The mobile navigation Sheet is an edge-attached full-bleed surface, but its header, scrollable navigation, preferences, and account controls share one content axis; only `SheetBody` scrolls and the footer remains visible. Flex/grid scroll children must have a zero minimum block size. Allow at most one vertical scroll owner per nested surface unless a documented child control needs its own scroll area.
- Textareas remain vertically resizable. Their viewport-aware maximum is owned by `--textarea-max-block-size` and content scrolls inside the control after reaching that limit.

## Responsive behavior

- Breakpoint values and responsive declarations are owned by `src/app/globals.css`; preserve the product transitions encoded there and verify both sides of material boundaries.
- Wide layouts use the persistent navigation rail and capped work surface. Narrow layouts use the shadcn Sheet navigation and place language/theme controls in the mobile menu. Compact layouts show project cards, wrap filters, and use two-column metrics.
- QA viewports: 390px, 768px, and 1440px. Verify additional intermediate widths when controls wrap.

## Interaction and motion

- Focus uses the semantic ring. shadcn controls retain their component focus implementation; link/custom-target focus is scoped so it does not override primitive-owned states.
- Hover/press: surface and foreground changes only. Do not add decorative scaling or glow.
- Simple transitions use explicit properties. Dialog and menu motion follows the installed shadcn/tw-animate-css component patterns.
- No layout movement for status, selected, loading, or validation states. Respect `prefers-reduced-motion`.
- Dragging tasks is optional. Status menus in the list, task detail, and Kanban card remain keyboard-accessible alternatives.

## Theme and accessibility contract

- System, Light, and Dark use the same semantic token names. Dark mode uses layered charcoal neutrals rather than pure black.
- Every overlay reads the shared popover/background/foreground tokens. Do not add a page-local popup palette.
- Sonner toasts use the `popover`, `popover-foreground`, `border`, and `muted-foreground` tokens for their shared surface and copy. Success, information, warning, and error remain identifiable through semantic icon colors; avoid rich saturated toast fills by default. The close button has a usable hit area, visible semantic focus, and Sonner's intentional corner overlap must remain clear of the viewport.
- Text and state indicators meet WCAG AA contrast targets. Never signal a state by color alone.
- Use semantic headings, labeled fields, named icon buttons, visible keyboard focus, keyboard-operable menus/dialogs, and touch-sized primary actions.
- Set the document language to `en-US`, `en-GB`, or `vi-VN` for the active static locale route.

## Layout rules by screen

- Landing: left-aligned message paired with a live workspace sample. The preview uses real sample tasks and data counts. It is not a decorative browser frame.
- Dashboard: editable-work metrics, project progress, near-term tasks, data-derived status counts, and activity explicitly labeled as sample data.
- Projects and tasks: keep search, filter, sort, selection, and pagination close to the data they control.
- Settings: section navigation beside one form surface. Save and reset remain visible at the page heading.
- Authentication: narrow focused form with visible disclosure that credentials are not sent or stored.

## Visual acceptance checks

1. The dashboard, projects table, task list, and Kanban board share the same type, row rhythm, border, and status rules.
2. English and Vietnamese controls wrap without clipped labels or displaced icons at 390px, 768px, and 1440px.
3. Light, Dark, and System render the sidebar, selects, dialogs, alerts, popovers, menus, and toasts with the active semantic tokens.
4. Project/task rows remain scannable without nested cards or decoration that competes with names, owners, dates, and status.
5. The landing preview reflects workspace sample data and clearly identifies the demo's local-only behavior.
6. Keyboard focus is visible once, appears in logical order, and does not collide with component focus styling.
7. Mobile routes have no unintended horizontal page overflow. Only the Kanban surface may scroll horizontally by design.
8. Reduced motion removes nonessential movement without hiding state changes or interaction feedback.
