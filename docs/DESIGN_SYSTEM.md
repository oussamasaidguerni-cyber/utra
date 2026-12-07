# UTRA — Design System

## Direction
Hybrid of **institutional + editorial + technical** aesthetics.

- Institutional: structured layouts, strong hierarchy, precise alignment, data-oriented presentation.
- Editorial: high-quality typography, generous spacing, restrained composition.
- Technical: functional metadata, tabular numerals, system-oriented details.

## Color tokens (dark primary)
- `--bg` `#0B0C0E` (main background)
- `--bg-secondary` `#101216` (secondary background)
- `--surface` `#16191E` (elevated surfaces)
- `--surface-2` `#1D2026` (secondary surfaces)
- `--text` `#F2F3F4` (primary text)
- `--text-secondary` `#9298A2`
- `--text-muted` `#666D78`
- `--border` `#292D34`
- `--border-subtle` `#22262C`

Semantic (used sparingly): success `#7FB08A`, warning `#D2B06A`, danger `#D46A6A`, info `#8AA7C8`.

## Typography
- **Sans:** DM Sans (with system fallbacks)
- **Mono:** IBM Plex Mono (metadata/technical)
- Base size: 15px, tight tracking for headings, tabular numerals for stats.
- Hierarchy: page title (28–32px semibold), section titles (15–16px), body (14px), metadata/labels (11–12px uppercase tracking).

## Spacing & radius
- Spacing scale: 4/8/12/16/24/32/40px.
- Radius: sm 4px, md 6px, lg 8px, panels 10px. Restrained, not overly rounded.

## Components (v0.1)
- `Button` (primary/secondary/ghost/danger, sm/md/lg)
- `Input` / `TextArea`
- `Select`
- `Dialog` (native `<dialog>`)
- `Badge`
- `EmptyState`
- `PageHeader`
- `Icon` (Lucide dynamic by name)
- `WidgetFrame` + Dashboard widget system

## Layout principles
- Avoid card overload; use borders, spacing, and typography for hierarchy.
- Desktop: persistent sidebar + content area.
- Mobile: top header + drawer navigation; single-column content.
- Dashboard: 12-column CSS grid on desktop, stacked on mobile.

## Motion
- Subtle 150–240ms transitions for hover/state/nav.
- Respects `prefers-reduced-motion`.
