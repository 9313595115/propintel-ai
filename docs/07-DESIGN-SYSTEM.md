# 07 · Design system (how PropIntel screens are built)

A short rulebook so every new page looks and behaves like the rest. Code lives in
`frontend/src/components/ui.tsx`, `Skeletons.tsx`, `tailwind.config.ts` and `src/app/globals.css`.

## Colour
| Token | Use |
|---|---|
| `ink` (navy, 950–300) | Text, sidebar, dark buttons. Body text `ink-900`, secondary `ink-500` |
| `brand` (teal) | Primary actions, links, active states. Used sparingly |
| `paper` / `paper-2` | Page background / subtle fills |
| `line` | Borders and dividers |
| `warn` / `bad` / `good` | Status only (demo-data notices, risks, gains). Always paired with an icon or text, never colour alone |
| Chart series | `src/lib/chartColors.ts` (validated for colour-blind separation). Series colours are never reused for status |

## Type
| Element | Style |
|---|---|
| Page title | Fraunces (display), 28 px phone / 32 px desktop |
| Headline money values | Fraunces, 36–48 px |
| Card title | Inter 15 px semibold |
| Body | Inter 14 px; small print 12–13 px |
| Labels | 11 px uppercase, letter-spaced, `ink-500` (`.label`) |
| Numbers | Always `.num` (tabular figures) so columns line up |

## Spacing
- Page header → content: 24 px (`mb-6`).
- Between page sections and between cards: 24 px (`gap-6` / `mt-6`).
- Between stat tiles: 12 px on phones, 16 px from tablet up (`gap-3 sm:gap-4`).
- Inside cards: 20 px padding (`p-5`); card header 14 px vertical.
- Stat tiles sit **two per row on phones**, four on desktop.
- Any grid or flex column that may contain a table gets `min-w-0`, so tables scroll inside their card instead of widening the page (every page is checked at 375 px).

## Components
| Component | When to use |
|---|---|
| `PageHeader` | Every page. Pass `crumbs` on detail pages; a string `title` also sets the browser-tab title |
| `Card`, `Stat`, `Badge`, `Notice` | Content blocks, KPI tiles, small labels, demo/limitation notices |
| `PageSkeleton` (`dashboard`, `detail`, `list`, `cards`, `form`, `split`, `panels`) | While a page loads, in the shape of that page. Not a spinner |
| `TableSkeleton`, `ChartSkeleton` | While part of a page loads |
| `Spinner` | Only for brief in-place actions (e.g. "checking your session") |
| `EmptyState` | When there is nothing to show yet: icon + what goes here + the action that fills it |
| `CommandPalette` | Ctrl+K quick switcher, mounted once in the app shell |

## Behaviour rules
- Every important button does something real; planned features are labelled **Planned**.
- Synthetic data is labelled wherever numbers appear.
- Keyboard: every control is reachable with Tab and shows a teal focus ring; Ctrl+K opens search; Esc closes dialogs.
- Motion: loading pulses are switched off for people who ask their device to reduce motion.
- App icon: `src/app/icon.svg` (browser tab), `apple-icon.tsx` (phone home screen), `manifest.ts` (install name and colours).

## Charts
All charts live in `src/components/charts.tsx` and follow the same rules:
- **Hover or tap shows exact values.** The scenario chart's tooltip also shows the base-case 80% range.
- **Every chart has a Chart / Table switch** (top right). The table holds the same numbers, for screen readers, colour-blind readers and anyone who wants exact figures.
- **Shared axis formats:** money in ₹ L / Cr (64 px axis), prices as ₹6.2k per sq ft (52 px axis), quarters as "Q1 2024", years as "Today / Year 1…".
- **One y-axis per chart.** Bar charts always include zero, so bar lengths are honest.
- **A legend whenever there are 2 or more series.** Colours come from `chartColors.ts` in fixed order.
- **Negative numbers use a real minus sign** (−₹37,236, −0.3%).

## Maps on phones
On touch devices, one finger scrolls the page and two fingers move or zoom the map, and a small hint on the map says so. This stops people getting stuck inside a map while scrolling.
