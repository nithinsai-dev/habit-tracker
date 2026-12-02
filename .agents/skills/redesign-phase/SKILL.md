---
name: redesign-phase
description: Runs one phase of the HabitFlow frontend redesign (baseline, tokens, shell, dashboard, detail page, auth, polish) with verification, then stops for human review. Use when asked to build a redesign phase.
---

# Redesign phase workflow

Input: the phase number or name.

Phases:
0. Baseline: screenshot every current screen and write a checklist of existing behaviors (no code changes).
1. Design tokens and theme (light/dark).
2. App shell: top bar, layout, navigation.
3. Dashboard: stats strip, habit rows, filters, search, new-habit flow.
4. Habit detail: heatmap hero, stats, notes timeline, edit/archive/delete.
5. Auth screens.
6. Polish: states, accessibility, responsive pass, copy cleanup.

Steps for the chosen phase:
1. Confirm the current git branch is redesign/frontend-v2 (not main). Stop if not.
2. Read DESIGN.md, API_CONTRACT.md and the rules. Use the frontend-builder skill.
3. Post a short scope: files to change, components to create, what is out of scope.
4. Implement the phase.
5. Verify using the checklist in frontend-builder (console, 3 widths, 2 themes, keyboard).
6. Commit with message "redesign: phase N - <name>".
7. Write the report and STOP. Do not start the next phashase.