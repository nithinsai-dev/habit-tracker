# Frontend Rules (HabitFlow)

- Before any UI work, read DESIGN.md and follow it exactly. Do not invent colors, fonts or radii.
- Never use emoji in UI. Use Lucide icons.
- NEVER modify anything under /server (or the backend folder) or API_CONTRACT.md. If the frontend needs a different API, stop and ask.
- Work in small phases. After each phase: run the app, check the browser console, take a screenshot, then stop and report.
- Keep all existing features working (auth, create/edit/archive/delete, mark done, notes, streaks, freezes, achievements, theme toggle, heatmap).
- Do not add new dependencies without asking first.
- Do not claim something works unless you ran it.
- The backend returns emoji in strengthLevel, badge icons and freeze notes. Never render them raw.
- Strip emoji from strengthLevel and notes before display (or map by the word: Forming/Developing/Strong/Unbreakable).
- Map badge `id` to a Lucide icon in a frontend lookup table instead of using the `icon` field.