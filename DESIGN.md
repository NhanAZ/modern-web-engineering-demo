# Daymark Design System

## Direction

Daymark is a calm workspace for small product teams. The interface gives tasks, ownership, and project progress clear structure without adding decorative chrome. Neutral is the visual baseline. Color appears where it carries status or meaning. The layout uses a persistent navigation rail and an open work surface so people can move between projects and tasks without losing their place.

## Official foundation

- shadcn/ui configuration: Radix Nova, Base Color Neutral, CSS variables, Lucide icons, Geist, default radius, subtle menu accent.
- Tailwind CSS v4 utilities map to semantic CSS variables in `src/app/globals.css`.
- Shared interactive controls come from the editable shadcn/ui source in `src/components/ui/`.
- Preserve the configured Radix primitive family for this existing project.

## Color tokens

All values are expressed in OKLCH and exposed as semantic variables.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `oklch(0.995 0 0)` | `oklch(0.16 0 0)` | Page background |
| `foreground` | `oklch(0.17 0 0)` | `oklch(0.94 0 0)` | Primary text and icons |
| `card` | `oklch(1 0 0)` | `oklch(0.195 0 0)` | Work surfaces |
| `popover` | `oklch(1 0 0)` | `oklch(0.22 0 0)` | Menus and overlays |
| `primary` | `oklch(0.22 0 0)` | `oklch(0.91 0 0)` | High-emphasis action |
| `secondary` | `oklch(0.965 0 0)` | `oklch(0.25 0 0)` | Secondary action |
| `muted` | `oklch(0.965 0 0)` | `oklch(0.245 0 0)` | Quiet surface |
| `muted-foreground` | `oklch(0.49 0 0)` | `oklch(0.69 0 0)` | Supporting text |
| `accent` | `oklch(0.95 0 0)` | `oklch(0.28 0 0)` | Hover and selection |
| `border` | `oklch(0.89 0 0)` | `oklch(1 0 0 / 11%)` | Boundaries and dividers |
| `ring` | `oklch(0.48 0 0)` | `oklch(0.68 0 0)` | Keyboard focus |
| `control-track` | `color-mix(in oklab, foreground 56%, background)` | `color-mix(in oklab, foreground 56%, background)` | Slider, Progress, and unchecked Switch tracks; at least 4.5:1 contrast against adjacent surface |

Semantic state tokens use restrained success, warning, information, and danger hues. Status badges always include text. Color is supplemental. Chart values use a neutral five-step ramp because the dashboard communicates counts rather than unrelated branded categories. Avoid assigning color based on project fixture metadata.

## Typography

- Font: self-hosted Geist variable from the official `geist` package. Verify Vietnamese glyph coverage in the browser.
- Default body/control size: 14px with 1.5 line height.
- Supporting text: 12px. Compact metadata: 11px. Do not reduce control labels below 12px.
- Section title: 15px / 1.35, weight 560.
- Page title: 25-31px / 1.2, weight 570.
- Landing display title: fluid 40-68px / 1.04, weight 540. Keep its width and line count tied to the message.
- Use tabular numerals for counts and percentages. Use normal casing except for user data and established labels.
- Vietnamese copy may wrap to another line. Do not clip labels to preserve an English-only width.

## Spacing, density, and layout

- Base spacing unit: 4px. Working scale: 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 78px.
- Content-first surfaces use `--surface-content-inset`: 20px above 620px and 16px at or below 620px. Apply the shared `.surface-content` variant when the surface owns its content inset; do not suppress a leading or trailing inset unless adjacent composition supplies that clearance.
- DataTables inside surfaces with a toolbar/header and footer use the shared `Table` `edgeInset="surface"` composition. First and last cells in the header and body use `--surface-content-inset` to align selection and action columns with adjacent content axes; the footer and its task filter toolbar use the same token. Within a column, headers align to actual text origins for labels and identifiers, or to the visible boundary of a composite control, badge, avatar, or leading icon when that defines the column. Centered controls, numeric values, and right-aligned actions keep their intentional axes. Interior cells retain their normal density, and row separators continue to span the table. Standalone tables inside already-padded content keep their default cell inset. Mobile project rows retain their 16px card inset.
- Anchored floating overlays keep at least 12 CSS px of measured clearance from every visible viewport edge, use a shared 4px side offset and 0px alignment offset, and retain Radix's native viewport/clipping-ancestor collision boundary. The shared collision padding is 12.5px to cover fractional content geometry while meeting the 12px rendered minimum. The minimum may fall to 8px only when a documented narrow-viewport constraint requires it. Full-screen dialogs, edge-attached sheets, and drawers are intentional boundary exceptions.
- Comparable list popups such as language radio menus and data Selects use a single 4px content inset (`p-1`). Choice rows share 28px height, 4px block padding, 6px leading padding, 32px trailing indicator space, and an 8px row radius inside the 10px popup radius. Put the inset at one shared composition layer; group padding must not add a second inset. Scrollbar gutter is not content inset: transient popups use `auto`, so their logical 4px inset stays balanced while short and only native scrollbar clearance is added when overflow exists.
- Desktop workspace rail: 232px. Page content is capped at 1440px with 20-48px responsive gutters.
- Utility bar: at least 62px high. Workspace header peers use the official Button `lg` variant for labeled actions and locale controls, and `icon-lg` for icon-only actions; these variants render at a consistent 36px height so adjacent popup clearance stays even. Do not recreate these sizes with local height overrides. Compact controls outside that toolbar use the official `default` variant at 32px. Use a 40px hit area for icon-only actions when practical.
- Filter bars and single-line forms use the shared 32px default control size across Input, Select, and Button-based Combobox triggers. Bulk actions shown in a filter bar use the same default Button size. Dialog footer actions use the default Button size as well. Multi-line fields and separate compact action groups may differ when their purpose is clear.
- Slider and Progress tracks are 6px high and use `control-track`. Slider thumbs are 16px with theme-aware fill and a semantic border; 12px preference scale labels center on the actual minimum, midpoint, and maximum anchors with 40px endpoint clearance. Switch tracks use the same theme-aware token; the thumb is 16px (12px in the small variant) and travels within the track endpoints.
- Keep dashboard metrics as one ruled strip. Do not wrap every number in a card.
- Desktop Dashboard sections use two row-aligned pairs: Project progress / Coming up, then Work by status / Recent activity. Keep each section at its natural height with `align-items: start`; do not stretch panels to equal heights. Stacked layouts follow the document order. Project progress rows share a 96px comparison track and a 104px trailing status column, so progress tracks stay on one x-axis across English and Vietnamese. The progress track is hidden below 640px.
- Use a border surface when it groups a real table, form, menu, preview, or interaction. Keep page sections and simple lists unboxed.
- Default density is balanced. Compact density reduces row spacing only. It does not shrink type or hit targets.

## Components and shape

- Base radius: `0.625rem`, derived through the shadcn radius scale.
- Buttons, fields, menus, and dialog surfaces use the official Nova component composition and semantic tokens.
- Default icon sizes: 16px for controls, 18-20px for section cues, and 24px only for prominent empty/error illustration. Align icon centers optically with text.
- Keep 8px between an icon and its label. Icon-only buttons must have an accessible name and a visible focus state.
- For geometry-aligned controls, icon/frame, icon/control, text/control, and repeated-row centers should differ by no more than 1 CSS pixel. Keep inline and block padding symmetrical unless a documented component composition requires otherwise. Render SVGs as block/flex items inside icon frames so inline baseline space cannot shift their center. Record and visually review any intentional optical adjustment.
- Use status text rather than decorative badges. Use cards for task drag boundaries, not as wrappers around every dashboard section.
- Mobile projects become readable rows with the same selection and actions. The Kanban board scrolls horizontally within its surface.

## Scroll architecture

- Keep native scrolling for the document and bounded panels. Use a neutral thumb over a transparent track: `--scrollbar-thumb` is `oklch(0.58 0 0)` in Light and `oklch(0.56 0 0)` in Dark. Preserve native wheel, touch, keyboard, and track behavior; forced-colors mode returns to system scrollbar colors.
- Scrollbar styling and gutter reservation are separate policies. The document uses a stable gutter to avoid width shifts when modal scroll locking toggles; nested owners default to `auto`. The Task Editor body is an explicit stable-gutter exception because Playwright verifies form control widths stay stable as the description grows. Reserve any other nested gutter only for a named owner with the same measured short-to-overflow benefit. Scroll containers inherit the same theme-aware colors. Do not hide scrollbars or replace all native scrolling with ScrollArea.
- Projects and task table wrappers delegate horizontal overflow to shadcn `Table`'s `[data-slot="table-container"]`; wrappers must not add a second scroll owner. The Kanban viewport owns horizontal board scrolling; settings tabs own horizontal overflow only at narrow widths. The document owns ordinary page scrolling.
- Bounded form dialogs and task detail sheets keep their header and action footer visible while `DialogBody` or `SheetBody` owns vertical scrolling. `SheetBody` supplies a 16px horizontal inset to align with `SheetHeader` and `SheetFooter`; opt out only for an intentional full-bleed section with its own inner inset. `DialogBody` uses a 4px expanded scrollport with matching inner padding so focus rings clear the client clip edge; the Task Editor reserves its measured native gutter so field widths do not shift when content overflows. The mobile navigation Sheet is an edge-attached full-bleed surface, but its header, scrollable navigation, preferences, and account controls share the `p-4` content axis; only `SheetBody` scrolls and the footer remains visible. Flex/grid scroll children must have a zero minimum block size. Allow at most one vertical scroll owner per nested surface unless a documented child control needs its own scroll area.
- Textareas remain vertically resizable. Content sizing is capped at `--textarea-max-block-size: min(40dvh, 24rem)` and scrolls inside the control after reaching that limit.

## Responsive behavior

- Wide: 232px navigation rail beside the work surface. Maximum content width is 1440px.
- At 1120px: reduce rail and content gutters. Dashboard columns stack.
- At 820px: replace the rail with a shadcn Sheet. Place language and theme controls in the mobile menu.
- At 620px: use 16px gutters, stack page actions, show project cards, wrap filters, and use two-column metrics.
- QA viewports: 390px, 768px, and 1440px. Verify additional intermediate widths when controls wrap.

## Interaction and motion

- Focus: 2px semantic ring with a 3px offset for links and custom keyboard targets. shadcn controls retain their official focus implementation.
- Hover/press: surface and foreground changes only. Do not add decorative scaling or glow.
- Simple transitions: explicit properties, 120-160ms, ease-out. Dialog and menu motion follows the installed shadcn/tw-animate-css component patterns.
- No layout movement for status, selected, loading, or validation states. Respect `prefers-reduced-motion`.
- Dragging tasks is optional. Status menus in the list, task detail, and Kanban card remain keyboard-accessible alternatives.

## Theme and accessibility contract

- System, Light, and Dark use the same semantic token names. Dark mode uses layered charcoal neutrals rather than pure black.
- Every overlay reads the shared popover/background/foreground tokens. Do not add a page-local popup palette.
- Sonner toasts use the `popover`, `popover-foreground`, `border`, and `muted-foreground` tokens for their shared surface and copy. Success, information, warning, and error remain identifiable through semantic icon colors; avoid rich saturated toast fills by default. The close button has a 24px hit area, visible semantic focus, and Sonner's intentional corner overlap must remain clear of the viewport.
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
