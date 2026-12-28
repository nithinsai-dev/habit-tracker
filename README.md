# HabitFlow — Full-Stack Habit Tracker

A modern, full-stack habit tracking application built with the **MERN** stack (MongoDB, Express, React, Node.js) and deployed on **Vercel + MongoDB Atlas**. Track daily, weekday, or weekend habits, protect streaks with monthly freezes, and visualize consistency with interactive **52-week GitHub-style streak grids**.

- **Live App:** [habit-tracker-tau-self.vercel.app](https://habit-tracker-tau-self.vercel.app/)
- **Demo Video:** [Watch on YouTube](https://youtu.be/unIG7MLNmmE)

---

## Key Features

- **52-Week GitHub-Style Streak Grid**: Interactive yearly contribution heatmap on every habit detail page (plus a combined all-habits activity map on the **Insights** tab) — click any day to backfill missed check-ins, log numeric counts, or edit reflection notes.
- **Today-First Dashboard & 7-Day Week Strip**: Daily SVG progress ring, active and all-time best streak stats, and an interactive 7-day strip to view or backfill recent days in one click.
- **Boolean & Numeric Habits**: Track simple check-offs or numeric targets (glasses, pages, minutes, steps) with inline progress rings and `+` / `-` steppers.
- **Routine Grouping & Quick-Start Templates**: Group habits by **Morning / Afternoon / Evening / Anytime** (or switch to a flat list), with 1-click starter templates for new accounts.
- **Forgiving Streaks & Monthly Freezes**: Frequency-aware streak math (`daily`, `weekdays`, `weekends`) with timezone-safe `YYYY-MM-DD` date handling, 60-day **Habit Strength** scores, and 2 monthly **Streak Freezes** with a 1-click dashboard banner when a streak is at risk.
- **Insights & Achievements**: Dedicated **Insights** tab powered by `/api/habits/analytics` (all-habits yearly heatmap, 30-day perfect days, weekday consistency breakdown, 6-month trend, and category focus) plus unlockable milestone badges.
- **Instant Check-In, Undo Toasts & Curated Themes**: Optimistic UI updates with 5-second Undo toasts, curated per-habit accent colors, archive/restore support, and crisp dark & light modes.
- **Hardened Authentication & API**: Bcrypt password hashing, JWT auth, rate-limited auth routes, strict input validation, and same-origin production routing.

---

## Tech Stack

### Frontend

- **Framework**: React 19 + Vite
- **Routing**: React Router DOM v7
- **HTTP Client**: Axios with timezone-aware `today` interceptor and 401 handling
- **Styling**: Custom CSS Design System (`DESIGN.md` — CSS Custom Properties + `color-mix()`)
- **Icons & Motion**: Lucide React + Canvas Confetti (respecting `prefers-reduced-motion`)

### Backend & Deployment

- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js v5
- **Database**: MongoDB Atlas with Mongoose ODM (serverless connection caching)
- **Authentication**: JWT (`jsonwebtoken`) + `bcryptjs`
- **Hosting**: Vercel Services (Frontend SPA + Express API under one domain via `vercel.json`)

---

## Getting Started Locally

### Prerequisites

- **Node.js** (v18 or newer recommended)
- **MongoDB** (local instance at `mongodb://localhost:27017` or a MongoDB Atlas URI)

### 1. Backend Setup

```bash
cd Back-end
npm install
```

Create `Back-end/.env`:

```env
MONGO_URL=mongodb://localhost:27017/habittracker
JWT_SECRET=your_super_secret_jwt_key
PORT=3000
```

Start the backend server:

```bash
npm run dev
```

*Runs on `http://localhost:3000`.*

### 2. Frontend Setup

```bash
cd Front-end/react-app
npm install
npm run dev
```

*Runs on `http://localhost:5173` (automatically connects to `http://localhost:3000` in dev and same-origin `/api/*` in production).*

---

## Useful Scripts

From the repository root:

```bash
npm run dev:backend                     # Start backend with nodemon
npm run dev:frontend                    # Start frontend Vite dev server
npm run build:frontend                  # Build production frontend bundle
npm test --prefix Back-end              # Run backend streak & regression tests
npm run lint --prefix Front-end/react-app  # Lint frontend code
```

---

## Deployment (Vercel + MongoDB Atlas)

This repo includes a root [vercel.json](./vercel.json) that deploys both `Front-end/react-app` and `Back-end` together via Vercel Services.

Set these environment variables in your Vercel project settings:

- `MONGO_URL` — Your MongoDB Atlas connection string (`mongodb+srv://...`)
- `JWT_SECRET` — A strong random 64-character secret
- `NODE_ENV` — `production`

---

## License

This project is licensed under the MIT License.
