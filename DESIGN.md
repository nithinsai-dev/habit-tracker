# HabitFlow Design System (v3: Tactile Routine Ledger)

## Principles
- Calm, structured, high-craft. Content and streaks are the hero, never noisy decoration.
- Crisp dark and light neutral surfaces with curated per-habit accent colors applied subtly (indicator bar, 7-day strip, check control, and the GitHub contribution grid).
- Hierarchy comes from typography, spacing, and quiet borders — no heavy drop shadows or glassmorphism.
- NO raw emoji anywhere in the UI. Icons come from Lucide only (stroke 1.5).
- **GitHub-style 52-week contribution heatmap grid is a core signature element** — always featured prominently on Habit Detail and in the Insights overview.

## Color (tokens as CSS variables; both themes required)
- Dark:  `bg #0A0A0B` | `surface #111113` | `border #1F1F23` | `text #EDEDEF` | `muted #8B8B94`
- Light: `bg #FAFAFA` | `surface #FFFFFF` | `border #E6E6EA` | `text #111113` | `muted #6B6B76`
- Primary Accent: `#3ECF8E`
- Curated Habit Colors: `#3ECF8E` (Emerald), `#8B7CFF` (Violet), `#22D3EE` (Cyan), `#F59E0B` (Amber), `#FB7185` (Coral), `#38BDF8` (Sky), `#FB923C` (Orange)
- Semantic: Danger `#F0524D` | Warning `#E5A33D` | Freeze `#38BDF8`
- Heatmap: 5 discrete steps derived via `color-mix()` from surface to `--habit-accent` (15%, 35%, 55%, 80%, 100%)

## Typography
- UI: Inter (system sans fallback). Numbers/stats/dates: `font-variant-numeric: tabular-nums`.
- Scale: 12 / 14 / 16 / 20 / 28 / 40. Weights: 400, 500, 600 only.
- Headings tight (`letter-spacing: -0.02em`). Labels 12px uppercase for section/stat labels.

## Layout & Shape
- 8px spacing grid. Max content width `1080px`, centered.
- Radius: `8px` (controls), `12px` (cards), `999px` (progress rings & pill badges).
- Cards: 1px border, no heavy shadow. Hover subtly brightens border or background.

## Screens
1. **Dashboard — Today**: Top bar (`Today` / `Insights` navigation, Achievements, theme, sign out); hero overview with SVG daily progress ring, active streak, freeze shield, and primary CTA; actionable Freeze banner when a streak is at risk; interactive 7-day week date strip for viewing/backfilling recent days; routine grouping (`Morning / Afternoon / Evening / Anytime`) or flat view; tactile habit rows with per-habit color accents, interactive 7-day mini strip, and 1-tap check / numeric stepper; starter templates on empty state.
2. **Dashboard — Insights**: Powered by `GET /api/habits/analytics` — All-Habits 52-week GitHub Contribution Grid, summary stats (Total check-ins, Perfect days, 30-day rate), Day-of-week chart, 6-month trend chart, and Category breakdown.
3. **Habit Detail**: Action bar; Freeze / Archive banners; Title header with inline check or numeric stepper; **Hero full-width 52-week GitHub Contribution Grid** (interactive backfill & note editing on any past day); 4-stat strip; Notes timeline & Weekday breakdown chart.
4. **Auth**: Single centered form, clean text wordmark, no card glow.

## States (all required)
Loading skeletons, empty state with starter templates / clear CTA, error with retry, disabled, `focus-visible` ring (2px accent), Undo toast notifications.

## Motion & Accessibility
- 150ms `ease-out` for color/opacity/ring progress. Subtle confetti only on "All done today" milestone, strictly respecting `prefers-reduced-motion`.
- Contrast AA minimum, full keyboard navigation, `aria-label` on all icon buttons and heatmap cells.
