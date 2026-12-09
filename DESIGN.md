# Daymark Design System

## Design philosophy

Daymark is a steady, human workspace for teams. The interface uses modern functional minimalism: clear hierarchy, intentional density, quiet surfaces, and direct language. It should feel composed and useful rather than empty or ornamental.

The product identity comes from a deep pine primary, a small warm clay accent, precise typography, and a restrained diamond mark. No gradient, glow, blur panel, or decorative card is used without a clear role.

## Typography

- Primary family: system UI stack (`Inter`, `Segoe UI`, `Roboto`, `Helvetica`, `Arial`, sans-serif) to avoid an external font request and keep static hosting self-contained.
- Weights: 400 regular, 500 medium, 600 semibold, 700 bold for rare emphasis.
- Body: 14px, 1.5 line height. Compact controls and metadata: 10–12px. Page headings: 25–32px. Landing headline: fluid 42–78px.
- Headings use tight tracking; supporting content uses readable line-height and moderate measure.

## Layout and spacing

- Workspace sidebar: 248px desktop, 220px compact desktop, replaced by an accessible sheet below 760px.
- Workspace top bar: 64px desktop and 58px mobile.
- Main content maximum width: 1440px. Default desktop page inset: 36px; tablet: 24px; mobile: 16px.
- Spacing follows a 4px base rhythm: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Dense data tables scroll within their panel on narrow screens; they do not force body overflow.

## Semantic color tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--background` | `#f5f7f6` | `#121916` | App canvas |
| `--surface` | `#ffffff` | `#1a231e` | Cards and sheets |
| `--overlay` | `#ffffff` | `#202a24` | Menus and popovers |
| `--foreground` | `#19211d` | `#e7eee9` | Primary text |
| `--muted` | `#f0f3f1` | `#202a24` | Quiet surface |
| `--muted-foreground` | `#727d77` | `#9ba9a1` | Supporting text |
| `--border` | `#e4e9e6` | `#2b3730` | Hairline separation |
| `--primary` | `#245a49` | `#a3c8b4` | Primary action and focus |
| `--danger` | `#b64d43` | `#e18477` | Destructive and error states |
| `--success` | `#397c5d` | `#8fc3a4` | Completion and positive state |
| `--warning` | `#b77a33` | `#dca664` | Attention state |
| `--info` | `#4d7588` | `#8bb5c4` | Informational state |

All product colors are expressed as semantic CSS variables. Chart tokens stay distinct from status colors and shift for dark surfaces.

## Components and optical alignment

- Shared radius: 11px panels, 8px controls, 6px small tags; pill shapes are reserved for compact status where useful.
- Button heights: 32px default, 28px small, 36px large. Icon controls keep a minimum 32px visual box; mobile targets receive comfortable hit areas.
- Icons: Lucide at 14–18px for controls and navigation, 1.7–2px stroke; pair text and icons with 6–10px gaps.
- Inputs use 32–36px height, 10px horizontal inset, and a single visible focus ring.
- Popovers and menus use semantic overlay tokens, one elevated shadow, and clear edge inset. Dialog and sheet layers sit above the sticky header.
- Selection is expressed with background, text, and an indicator, not color alone.

## Themes

System, Light, and Dark are available. Light and Dark use separate values for page, surface, overlay, border, primary, status, and chart roles. Dark surfaces are layered charcoal-green; they are not a literal color inversion. A small inline bootstrap applies a stored preference before paint, while the provider handles changes and system preference updates.

## Motion

- Simple hover, focus, and selection feedback uses CSS color and transform transitions, generally 120–160ms.
- Overlay motion is supplied by the accessible Radix-backed shadcn primitives and remains interruptible.
- The Kanban board uses native drag events with immediate feedback; no decorative animation is added.
- `prefers-reduced-motion` minimizes transitions and disables smooth scrolling.

## Accessibility

- Use semantic headings, labels, table structures, live status announcements, and accessible names for icon-only controls.
- Keep keyboard focus visible and keyboard interactions within menus, command palette, dialogs, and sheets.
- Target WCAG 2.2 AA contrast and minimum practical touch targets. Statuses also include text and indicators.
- Respect reduced motion. Avoid horizontal page overflow at 320px and keep dense tables inside horizontal scroll containers.
