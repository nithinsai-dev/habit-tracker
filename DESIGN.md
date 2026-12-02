# HabitFlow Design System (Direction: Minimal & Sharp)

## Principles
- Calm, dense, confident. Content is the hero, not decoration.
- One accent color, used sparingly: primary action, the heatmap, active state.
- Hierarchy comes from size, weight and spacing, not from boxes and glows.
- NO emoji anywhere in the UI. Icons come from Lucide only (stroke 1.5).
- NO gradients, glows, glassmorphism, or drop shadows heavier than 1px borders.

## Color (tokens as CSS variables; both themes required)
Dark:  bg #0A0A0B | surface #111113 | border #1F1F23 | text #EDEDEF | muted #8B8B94
Light: bg #FAFAFA | surface #FFFFFF | border #E6E6EA | text #111113 | muted #6B6B76
Accent: #3ECF8E (change this one line to re-theme)
Danger: #F0524D | Warning: #E5A33D
Heatmap: 5 steps from surface to accent (opacity 0.15, 0.35, 0.55, 0.8, 1.0)

## Typography
- UI: Inter (or Geist). Numbers/stats: same family with tabular-nums.
- Scale: 12 / 14 / 16 / 20 / 28 / 40. Weights: 400, 500, 600 only.
- Headings tight (letter-spacing -0.02em). Labels 12px uppercase only for section labels.

## Layout & shape
- 8px spacing grid. Max content width 1080px, centered.
- Radius: 8px (controls), 12px (cards). Nothing rounder.
- Cards: 1px border, no shadow. Hover = border brightens, no movement.
- Habit list = rows (not big cards): name, category dot, streak, 7-day mini strip, check button.

## Screens
1. Dashboard: slim top bar; stats as one inline strip (not 4 boxes); habit rows; filter chips become a quiet text tab row.
2. Habit detail: heatmap is the hero, full width, directly under the title. Stats beside/below it. Notes timeline under that.
3. Auth: single centered form, no card glow, brand as text wordmark.

## States (all required)
Loading skeletons, empty state with one clear action, error with retry, disabled, focus-visible ring (2px accent).

## Motion
150ms ease-out for color/opacity only. Respect prefers-reduced-motion.

## Accessibility
Contrast AA minimum, full keyboard navigation, aria-labels on icon buttons, heatmap cells readable by screen reader.