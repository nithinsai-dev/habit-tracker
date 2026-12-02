# HabitFlow API Contract

> Generated strictly from static inspection of the backend (`Back-end/`) and frontend (`Front-end/react-app/src/`).  
> Items marked **`VERIFY`** highlight inconsistencies, undocumented behaviors, or potential bugs observed in the code.  
> Items marked **`UNKNOWN`** indicate behavior that cannot be determined from the repository alone (e.g., runtime environment values not committed or untyped fields).

---

## 1. Base URL & Authentication Mechanism

### Base URL & Transport
- **Backend Server**: Express app listening on `process.env.PORT || 3000` (`Back-end/index.js:14,38-40`). `Back-end/.env:3` sets `PORT = 3000`, so the local base URL is `http://localhost:3000` (HTTP, no TLS configured in Express).
- **CORS**: `app.use(cors())` with default options (`Back-end/index.js:12`) — allows all origins; does not configure cookie credentials.
- **Route Mounts** (`Back-end/index.js:16,20-21`):
  - `GET /api/health`
  - `/api/habits/*` → `Back-end/routes/habit.js`
  - `/api/auth/*` → `Back-end/routes/authRoutes.js`
- **Frontend Base URL**: Configured in `Front-end/react-app/src/api/axios.js:3-5`:
  ```js
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000"
  ```
  No `.env` file exists in `Front-end/react-app/`, so development defaults to `http://localhost:3000` (`Vite` proxy is not configured in `Front-end/react-app/vite.config.js:1-10`).

### Auth Mechanism (Header vs Cookie & Token Format)
- **Transport**: **HTTP `Authorization` header** (Bearer token), **not cookies**.
- **Token Format**: JSON Web Token (JWT) signed with `jsonwebtoken` (`Back-end/routes/authRoutes.js:33-37,70-74`):
  - **Payload**: `{ userId: user._id }`
  - **Expiry**: `"7d"` (7 days)
  - **Signing secret**: `process.env.JWT_SECRET || "default_jwt_secret"` (`Back-end/routes/authRoutes.js:35,72`)
  - **Verification secret**: `process.env.JWT_SECRET` (`Back-end/middleware/authMiddleware.js:13`) — **`VERIFY`**: `authMiddleware.js` has no `"default_jwt_secret"` fallback! If `JWT_SECRET` is unset, registration/login will sign tokens that `authMiddleware` rejects with `401`.
- **Middleware Validation** (`Back-end/middleware/authMiddleware.js:3-19`):
  - Checks `req.headers.authorization`.
  - If missing or `!authHeader.startsWith('Bearer')` → returns `401` `{ message: "No token Provided" }`.
  - Extracts `const token = authHeader.split(' ')[1]` and calls `jwt.verify(token, process.env.JWT_SECRET)`.
  - On success: sets `req.userId = decoded.userId` and calls `next()`.
  - On failure (expired, malformed, bad signature, or missing token after `"Bearer"`): returns `401` `{ message: "Invalid or Expired Token" }`.
  - **`VERIFY`**: `authHeader.startsWith('Bearer')` does not require a trailing space, so e.g. `Authorization: BearerXYZ` passes the first `if` and fails in `jwt.verify` with `"Invalid or Expired Token"` instead of `"No token Provided"`.

### How the Frontend Sends Auth
- On login (`Front-end/react-app/src/pages/Login.jsx:30-34`) and registration (`Front-end/react-app/src/pages/Register.jsx:42-46`), the frontend stores `res.data.token` in `localStorage` under `'token'` and `res.data.email` under `'userEmail'`.
- Axios request interceptor (`Front-end/react-app/src/api/axios.js:7-15`) reads `localStorage.getItem('token')` on every request and attaches:
  ```http
  Authorization: Bearer <token>
  ```

### What Happens on `401`
- Axios response interceptor (`Front-end/react-app/src/api/axios.js:17-30`):
  - If `error.response?.status === 401` and `window.location.pathname` does **not** include `'/login'` or `'/register'`:
    1. Removes `'token'` and `'userEmail'` from `localStorage`.
    2. Performs a hard browser redirect via `window.location.href = '/login'`.
  - Still returns `Promise.reject(error)`, so component-level `catch` handlers (e.g., error toasts in `HabitTracker.jsx:53-55` or redirect in `HabitDetail.jsx:58-63`) may also fire momentarily before/during the page reload.

---

## 2. Endpoints

> Global error handler (`Back-end/index.js:24-29`): Any unhandled error passed to `next(err)` (such as malformed JSON caught by `express.json()`) returns `status = err.status || 500` with `{ message: err.message || "Internal server error" }`.

### 2.1 Health Check

#### `GET /api/health`
- **Source**: `Back-end/index.js:16-18`
- **Auth required**: No
- **Params / Query / Body**: None
- **Frontend usage**: Not called by the frontend.
- **Success Response (`200 OK`)**:
  ```json
  {
    "status": "ok",
    "timestamp": "2026-12-01T12:00:00.000Z"
  }
  ```
- **Error Responses**: None explicitly handled (falls through to global error handler on unexpected errors).

---

### 2.2 Authentication Endpoints (`/api/auth`)

#### `POST /api/auth/register`
- **Source**: `Back-end/routes/authRoutes.js:12-48`
- **Auth required**: No
- **Frontend usage**: `Front-end/react-app/src/pages/Register.jsx:36-39`
- **Request Body (`application/json`)**:
  | Field | Type | Required | Validation / Notes |
  | --- | --- | --- | --- |
  | `email` | `string` | Required | Trimmed, lowercased, matched against `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` (`authRoutes.js:9,16,24`) |
  | `password` | `string` | Required | `password.length >= 6` (`authRoutes.js:20`) |
- **Success Response (`201 Created`)**:
  ```json
  {
    "message": "Account created successfully",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "email": "user@example.com"
  }
  ```
  - **`VERIFY`**: Does not return `id` (unlike `POST /api/auth/login` and `GET /api/auth/me`).
- **Error Responses**:
  - `400 Bad Request`: `{ "message": "Please provide a valid email address" }` (`authRoutes.js:17`)
  - `400 Bad Request`: `{ "message": "Password must be at least 6 characters long" }` (`authRoutes.js:21`)
  - `400 Bad Request`: `{ "message": "Email is already registered" }` (`authRoutes.js:27`)
  - `500 Internal Server Error`: `{ "message": "An error occurred during registration" }` (`authRoutes.js:46`) — **`VERIFY`**: non-string `email`/`password` (e.g., numbers/objects) throw `TypeError` on `.trim()` / `bcrypt.hash` and return `500` instead of `400`.

---

#### `POST /api/auth/login`
- **Source**: `Back-end/routes/authRoutes.js:51-85`
- **Auth required**: No
- **Frontend usage**: `Front-end/react-app/src/pages/Login.jsx:25-28`
- **Request Body (`application/json`)**:
  | Field | Type | Required | Validation / Notes |
  | --- | --- | --- | --- |
  | `email` | `string` | Required | Truthy check; trimmed and lowercased (`authRoutes.js:55,59`) |
  | `password` | `string` | Required | Truthy check; compared via `bcrypt.compare` (`authRoutes.js:55,65`) |
- **Success Response (`200 OK`)**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "email": "user@example.com",
    "id": "674c1a2b3c4d5e6f7a8b9c0d"
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: `{ "message": "Email and password are required" }` (`authRoutes.js:56`)
  - `400 Bad Request`: `{ "message": "Invalid email or password" }` (unknown email or wrong password) (`authRoutes.js:62,67`)
  - `500 Internal Server Error`: `{ "message": "An error occurred during login" }` (`authRoutes.js:83`)

---

#### `GET /api/auth/me`
- **Source**: `Back-end/routes/authRoutes.js:88-99`
- **Auth required**: Yes (`authMiddleware`, `Authorization: Bearer <token>`)
- **Params / Query / Body**: None
- **Frontend usage**: Not called by the frontend (`HabitTracker.jsx:43` reads `localStorage.getItem('userEmail')` instead).
- **Success Response (`200 OK`)**:
  ```json
  {
    "email": "user@example.com",
    "id": "674c1a2b3c4d5e6f7a8b9c0d"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{ "message": "No token Provided" }` or `{ "message": "Invalid or Expired Token" }` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "User not found" }` (`authRoutes.js:92`)
  - `500 Internal Server Error`: `{ "message": "Failed to fetch user profile" }` (`authRoutes.js:97`)

---

### 2.3 Habit Endpoints (`/api/habits`)

All `/api/habits` routes apply `router.use(authMiddleware)` (`Back-end/routes/habit.js:9`). Every endpoint below requires `Authorization: Bearer <token>` and may return `401` (`{ "message": "No token Provided" }` or `{ "message": "Invalid or Expired Token" }`).

#### `GET /api/habits`
- **Source**: `Back-end/routes/habit.js:251-286`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitTracker.jsx:48` (`api.get(\`/api/habits?archived=${viewArchived}\`)`)
- **Query Parameters**:
  | Param | Type | Required | Behavior |
  | --- | --- | --- | --- |
  | `archived` | `string` | Optional | Strict check `req.query.archived === 'true'`. When `'true'`, returns archived habits (`isArchived: true`); otherwise returns active habits (`isArchived: false`). (`habit.js:253-256`) |
- **Side Effects**: Calls `getAndResetUserFreezes(req.userId)` (`habit.js:75-89,259`), resetting `User.streakFreezesAvailable` to `2` if server month/year differs from `User.lastFreezeResetDate`.
- **Success Response (`200 OK`)**:
  Sorted by `createdAt` descending (`habit.js:257`). Note: `completionRate30` and `dayOfWeekStats` are **not** returned here.
  ```json
  {
    "habits": [
      {
        "_id": "674c1b103c4d5e6f7a8b9c0e",
        "name": "Drink Water",
        "description": "Stay hydrated",
        "completed": true,
        "streak": 4,
        "bestStreak": 10,
        "lastCompletedDate": "2026-12-01T10:15:00.000Z",
        "entries": [
          {
            "_id": "674c1b993c4d5e6f7a8b9c1f",
            "date": "2026-12-01T10:15:00.000Z",
            "dateStr": "2026-12-01",
            "note": "",
            "value": 8,
            "isFreeze": false
          }
        ],
        "targetType": "numeric",
        "targetValue": 8,
        "unit": "glasses",
        "category": "Health",
        "color": "#22d3ee",
        "frequency": "daily",
        "isArchived": false,
        "userId": "674c1a2b3c4d5e6f7a8b9c0d",
        "createdAt": "2026-11-20T08:00:00.000Z",
        "updatedAt": "2026-12-01T10:15:00.000Z",
        "__v": 1,
        "isCompletedToday": true,
        "todayValue": 8,
        "totalCompletions": 4,
        "last7Days": [
          {
            "dateStr": "2026-11-25",
            "completed": false,
            "isFreeze": false,
            "isScheduled": true
          }
        ],
        "habitStrength": 35,
        "strengthLevel": "Developing 🌿",
        "canFreezeYesterday": false
      }
    ],
    "streakFreezesAvailable": 2
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `500 Internal Server Error`: `{ "message": "Failed to fetch habits" }` (`habit.js:284`)

---

#### `GET /api/habits/badges`
- **Source**: `Back-end/routes/habit.js:289-298`, computed in `Back-end/utils/badgeEngine.js:5-161`
- **Auth required**: Yes
- **Params / Query / Body**: None
- **Frontend usage**: `Front-end/react-app/src/components/BadgeModal.jsx:12`
- **Success Response (`200 OK`)**: Array of 10 achievement objects (evaluated across all user habits, including archived).
  ```json
  [
    {
      "id": "first_step",
      "title": "First Step",
      "description": "Complete your first habit check-in.",
      "icon": "🌱",
      "category": "milestone",
      "maxProgress": 1,
      "progress": 1,
      "unlocked": true
    },
    {
      "id": "spark",
      "title": "Spark",
      "description": "Achieve a 3-day streak on any habit.",
      "icon": "🔥",
      "category": "streak",
      "maxProgress": 3,
      "progress": 2,
      "unlocked": false
    }
  ]
  ```
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `500 Internal Server Error`: `{ "message": "Failed to fetch badges" }` (`habit.js:296`)

---

#### `GET /api/habits/analytics`
- **Source**: `Back-end/routes/habit.js:301-353`
- **Auth required**: Yes
- **Params / Query / Body**: None
- **Frontend usage**: Not called by the frontend.
- **Success Response (`200 OK`)**: Aggregates `entries` across **all** user habits (including archived).
  ```json
  {
    "dayOfWeek": {
      "Mon": 5,
      "Tue": 4,
      "Wed": 6,
      "Thu": 3,
      "Fri": 5,
      "Sat": 2,
      "Sun": 1
    },
    "monthly": {
      "Jul 26": 0,
      "Aug 26": 0,
      "Sep 26": 4,
      "Oct 26": 10,
      "Nov 26": 8,
      "Dec 26": 4
    },
    "categories": {
      "Health": 14,
      "Learning": 12
    }
  }
  ```
  - **`VERIFY`**: `monthly` keys depend on server default locale (`d.toLocaleString('default', { month: 'short', year: '2-digit' })`, `habit.js:320,333`). Also counts every entry in `habit.entries` regardless of whether numeric `value >= targetValue`.
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `500 Internal Server Error`: `{ "message": "Failed to fetch analytics" }` (`habit.js:351`)

---

#### `GET /api/habits/:id`
- **Source**: `Back-end/routes/habit.js:356-399`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitDetail.jsx:43`
- **Path Parameters**:
  | Param | Type | Required | Notes |
  | --- | --- | --- | --- |
  | `id` | `string` (Mongo ObjectId) | Required | Matched with `{ _id: req.params.id, userId: req.userId }` |
- **Side Effects**: Calls `getAndResetUserFreezes(req.userId)` (`habit.js:363`).
- **Success Response (`200 OK`)**:
  ```json
  {
    "_id": "674c1b103c4d5e6f7a8b9c0e",
    "name": "Morning Run",
    "description": "5km outdoor run",
    "completed": false,
    "streak": 3,
    "bestStreak": 7,
    "lastCompletedDate": "2026-11-30T07:00:00.000Z",
    "entries": [],
    "targetType": "boolean",
    "targetValue": 1,
    "unit": "",
    "category": "Fitness",
    "color": "#fb923c",
    "frequency": "weekdays",
    "isArchived": false,
    "userId": "674c1a2b3c4d5e6f7a8b9c0d",
    "createdAt": "2026-11-01T08:00:00.000Z",
    "updatedAt": "2026-11-30T07:00:00.000Z",
    "__v": 3,
    "isCompletedToday": false,
    "todayValue": 0,
    "totalCompletions": 12,
    "completionRate30": 55,
    "habitStrength": 62,
    "strengthLevel": "Strong 🌳",
    "canFreezeYesterday": false,
    "last7Days": [],
    "dayOfWeekStats": {
      "Mon": 3,
      "Tue": 3,
      "Wed": 2,
      "Thu": 2,
      "Fri": 2,
      "Sat": 0,
      "Sun": 0
    },
    "streakFreezesAvailable": 2
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "Habit not found" }` (`habit.js:360`)
  - `500 Internal Server Error`: `{ "message": "Failed to fetch habit detail" }` (`habit.js:397`) — **`VERIFY`**: Invalid ObjectId `:id` throws Mongoose `CastError` and returns `500` instead of `400`/`404`.

---

#### `POST /api/habits`
- **Source**: `Back-end/routes/habit.js:402-450`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitTracker.jsx:74-83`
- **Request Body (`application/json`)**:
  | Field | Type | Required | Default / Validation |
  | --- | --- | --- | --- |
  | `name` | `string` | Required | Must be non-empty after `.trim()` (`habit.js:415`) |
  | `description` | `string` | Optional | `""`, trimmed (`habit.js:421`) |
  | `category` | `string` | Optional | `"General"`. Schema enum: `'Career' \| 'Health' \| 'Fitness' \| 'Finance' \| 'Learning' \| 'General'` (`models/habit.js:35`) |
  | `color` | `string` | Optional | `"#8b7cff"` (`habit.js:423`) |
  | `frequency` | `string` | Optional | `"daily"`. Schema enum: `'daily' \| 'weekdays' \| 'weekends'` (`models/habit.js:44`) |
  | `targetType` | `string` | Optional | `'numeric'` if `targetType === 'numeric'`, otherwise `'boolean'` (`habit.js:425`) |
  | `targetValue` | `number` | Optional | If `'numeric'`, `Math.max(1, Number(targetValue) || 1)`; otherwise forced to `1` (`habit.js:426`) |
  | `unit` | `string` | Optional | Trimmed; if `'numeric'` and falsy, defaults to `'times'`; if boolean and falsy, `''` (`habit.js:427`) |
- **Success Response (`201 Created`)**:
  Returns `habit.toObject()` with `completed: false`, `isCompletedToday: false`, `todayValue: 0`, `streak: 0`, `bestStreak: 0`, `totalCompletions: 0`, `habitStrength: 0`, `strengthLevel: "Forming 🌱"`, and `last7Days` (`habit.js:434-445`). Note: `completionRate30`, `canFreezeYesterday`, `dayOfWeekStats`, `streakFreezesAvailable` are omitted.
  ```json
  {
    "_id": "674c1f003c4d5e6f7a8b9c20",
    "name": "Read 20 pages",
    "description": "",
    "completed": false,
    "streak": 0,
    "bestStreak": 0,
    "lastCompletedDate": null,
    "entries": [],
    "targetType": "numeric",
    "targetValue": 20,
    "unit": "pages",
    "category": "Learning",
    "color": "#f472b6",
    "frequency": "daily",
    "isArchived": false,
    "userId": "674c1a2b3c4d5e6f7a8b9c0d",
    "createdAt": "2026-12-01T12:00:00.000Z",
    "updatedAt": "2026-12-01T12:00:00.000Z",
    "__v": 0,
    "isCompletedToday": false,
    "todayValue": 0,
    "totalCompletions": 0,
    "habitStrength": 0,
    "strengthLevel": "Forming 🌱",
    "last7Days": [
      { "dateStr": "2026-11-25", "completed": false, "isFreeze": false, "isScheduled": true }
    ]
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: `{ "message": "Habit name is required" }` (`habit.js:416`)
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `500 Internal Server Error`: `{ "message": "Failed to create habit" }` (`habit.js:448`) — **`VERIFY`**: Invalid `category` or `frequency` enum throws Mongoose `ValidationError` and returns `500` instead of `400`.

---

#### `PUT /api/habits/:id`
- **Source**: `Back-end/routes/habit.js:453-503`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitDetail.jsx:141-150`
- **Path Parameters**: `id` (`string`, Mongo ObjectId, required)
- **Request Body (`application/json`)**: Partial update; all fields optional (`habit.js:455-483`):
  | Field | Type | Required | Validation / Notes |
  | --- | --- | --- | --- |
  | `name` | `string` | Optional | If provided (`!== undefined`), must be non-empty after `.trim()` (`habit.js:466`) |
  | `description` | `string` | Optional | Trimmed if provided |
  | `category` | `string` | Optional | Schema enum (`'Career' \| 'Health' \| 'Fitness' \| 'Finance' \| 'Learning' \| 'General'`) |
  | `color` | `string` | Optional | Assigned directly |
  | `frequency` | `string` | Optional | Schema enum (`'daily' \| 'weekdays' \| 'weekends'`) |
  | `targetType` | `string` | Optional | Schema enum (`'boolean' \| 'numeric'`). **`VERIFY`**: Unlike `POST`, invalid values are not coerced to `'boolean'` and trigger `ValidationError` → `500`. |
  | `targetValue` | `number` | Optional | `Math.max(1, Number(targetValue) || 1)` (`habit.js:481`) |
  | `unit` | `string` | Optional | Trimmed if provided |
- **Success Response (`200 OK`)**:
  Same shape as `POST /api/habits` (`habit.toObject()` + `completed`, `isCompletedToday`, `todayValue`, `streak`, `bestStreak`, `totalCompletions`, `habitStrength`, `strengthLevel`, `last7Days`; omits `completionRate30`, `canFreezeYesterday`, `dayOfWeekStats`, `streakFreezesAvailable`).
  ```json
  {
    "_id": "674c1f003c4d5e6f7a8b9c20",
    "name": "Read 25 pages",
    "description": "Non-fiction",
    "completed": false,
    "streak": 0,
    "bestStreak": 0,
    "lastCompletedDate": null,
    "entries": [],
    "targetType": "numeric",
    "targetValue": 25,
    "unit": "pages",
    "category": "Learning",
    "color": "#f472b6",
    "frequency": "daily",
    "isArchived": false,
    "userId": "674c1a2b3c4d5e6f7a8b9c0d",
    "createdAt": "2026-12-01T12:00:00.000Z",
    "updatedAt": "2026-12-01T12:05:00.000Z",
    "__v": 0,
    "isCompletedToday": false,
    "todayValue": 0,
    "totalCompletions": 0,
    "habitStrength": 0,
    "strengthLevel": "Forming 🌱",
    "last7Days": []
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: `{ "message": "Habit name cannot be empty" }` (`habit.js:467`)
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "Habit not found" }` (`habit.js:472`)
  - `500 Internal Server Error`: `{ "message": "Failed to update habit" }` (`habit.js:501`)

---

#### `PATCH /api/habits/:id/toggle`
- **Source**: `Back-end/routes/habit.js:506-565`
- **Auth required**: Yes
- **Frontend usage**:
  - `Front-end/react-app/src/pages/HabitTracker.jsx:134` (no body)
  - `Front-end/react-app/src/pages/HabitDetail.jsx:91` (`{ note }`)
- **Path Parameters**: `id` (`string`, Mongo ObjectId, required)
- **Request Body (`application/json`)**:
  | Field | Type | Required | Default / Notes |
  | --- | --- | --- | --- |
  | `date` | `string \| number \| Date` | Optional | Parsed with `new Date(req.body.date)`; defaults to server `new Date()`. Converted via `toDateStr` (`habit.js:513-514`). Frontend never sends this. |
  | `note` | `string` | Optional | Defaults to `""` (`habit.js:515`). Only used when creating (completing) an entry, not when uncompleting. |
- **Behavior**:
  - Searches `habit.entries` for `dateStr === todayStr`.
  - If found → removes entry (`toggledState = false`).
  - If not found → pushes `{ date: clientDate, dateStr: todayStr, note, value: targetVal }` (where `targetVal` is `habit.targetValue || 1` for numeric, `1` for boolean) and sets `habit.lastCompletedDate = clientDate` (`toggledState = true`).
  - Recomputes stats with `computeHabitStats(habit, clientDate)`, persists `habit.streak`, `habit.bestStreak`, `habit.completed`.
- **Success Response (`200 OK`)**:
  Returns `habit.toObject()` + `completed`, `isCompletedToday`, `todayValue`, `streak`, `bestStreak`, `totalCompletions`, `completionRate30`, `habitStrength`, `strengthLevel`, `last7Days` (`habit.js:548-560`). Note: `canFreezeYesterday`, `dayOfWeekStats`, `streakFreezesAvailable` are omitted.
  ```json
  {
    "_id": "674c1b103c4d5e6f7a8b9c0e",
    "name": "Drink Water",
    "completed": true,
    "isCompletedToday": true,
    "todayValue": 8,
    "streak": 5,
    "bestStreak": 10,
    "totalCompletions": 5,
    "completionRate30": 17,
    "habitStrength": 22,
    "strengthLevel": "Forming 🌱",
    "last7Days": [],
    "entries": []
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "Habit not found" }` (`habit.js:510`)
  - `500 Internal Server Error`: `{ "message": "Failed to toggle habit" }` (`habit.js:563`)

---

#### `PATCH /api/habits/:id/progress`
- **Source**: `Back-end/routes/habit.js:568-630`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitTracker.jsx:173` (`{ delta }`)
- **Path Parameters**: `id` (`string`, Mongo ObjectId, required)
- **Request Body (`application/json`)**:
  | Field | Type | Required | Default / Notes |
  | --- | --- | --- | --- |
  | `date` | `string \| number \| Date` | Optional | Defaults to server `new Date()`. Frontend never sends this. |
  | `delta` | `number` | Optional | Defaults to `0` (`Number(req.body?.delta) || 0`). Added to current entry `value`, clamped `>= 0`. |
  | `value` | `number` | Optional | If `!== undefined`, overrides `(existingEntry.value || 0) + delta` with `Math.max(0, Number(req.body.value) || 0)` (`habit.js:593-595`). |
- **Behavior**:
  - Finds or creates today's entry; updates `value`.
  - If `newValue === 0`, removes all entries matching `todayStr` (`habit.js:600-601`).
  - If `newValue >= targetVal`, sets `habit.lastCompletedDate = clientDate`.
  - Recomputes stats via `computeHabitStats(habit, clientDate)` and saves `streak`, `bestStreak`, `completed`.
- **Success Response (`200 OK`)**:
  Same fields as `PATCH /api/habits/:id/toggle` (`todayValue: newValue`).
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "Habit not found" }` (`habit.js:572`)
  - `500 Internal Server Error`: `{ "message": "Failed to update habit progress" }` (`habit.js:628`)

---

#### `POST /api/habits/:id/freeze`
- **Source**: `Back-end/routes/habit.js:633-699`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitDetail.jsx:110` (no body)
- **Path Parameters**: `id` (`string`, Mongo ObjectId, required)
- **Request Body**: None read (always uses server `new Date()`).
- **Behavior**:
  1. Checks `User` exists and runs `getAndResetUserFreezes(req.userId)`. Rejects if `available <= 0`.
  2. Finds `targetFreezeDateStr`: `getPrevScheduledDateStr(todayStr, frequency)` if today is scheduled, else `getLastScheduledDateOnOrBefore(todayStr, frequency)`.
  3. Rejects if an entry already exists for `targetFreezeDateStr`.
  4. Pushes `{ date: new Date(y, m - 1, d), dateStr: targetFreezeDateStr, note: 'Streak Protected ❄️', isFreeze: true, value: habit.targetValue || 1 }`.
  5. Decrements `user.streakFreezesAvailable`, saves user, recomputes stats, saves `habit.streak` and `habit.bestStreak`.
- **Success Response (`200 OK`)**:
  Returns `habit.toObject()` + `streakFreezesAvailable`, `completed`, `isCompletedToday`, `todayValue`, `streak`, `bestStreak`, `totalCompletions`, `habitStrength`, `strengthLevel`, `canFreezeYesterday: false`, `last7Days` (`habit.js:681-694`). Note: `completionRate30` and `dayOfWeekStats` are omitted.
  ```json
  {
    "_id": "674c1b103c4d5e6f7a8b9c0e",
    "name": "Morning Run",
    "streakFreezesAvailable": 1,
    "completed": false,
    "isCompletedToday": false,
    "todayValue": 0,
    "streak": 4,
    "bestStreak": 7,
    "totalCompletions": 13,
    "habitStrength": 66,
    "strengthLevel": "Strong 🌳",
    "canFreezeYesterday": false,
    "last7Days": []
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: `{ "message": "No streak freezes remaining for this month" }` (`habit.js:640`)
  - `400 Bad Request`: `{ "message": "Previous scheduled day is already logged" }` (`habit.js:656`)
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "User not found" }` (`habit.js:636`) or `{ "message": "Habit not found" }` (`habit.js:644`)
  - `500 Internal Server Error`: `{ "message": "Failed to apply streak freeze" }` (`habit.js:697`)

---

#### `PATCH /api/habits/:id/archive`
- **Source**: `Back-end/routes/habit.js:702-721`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitDetail.jsx:123`
- **Path Parameters**: `id` (`string`, Mongo ObjectId, required)
- **Request Body**: None (toggles `habit.isArchived = !habit.isArchived`).
- **Success Response (`200 OK`)**:
  ```json
  {
    "message": "Habit archived successfully",
    "isArchived": true,
    "id": "674c1b103c4d5e6f7a8b9c0e"
  }
  ```
  (Or `"Habit restored successfully"` with `"isArchived": false`.)
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "Habit not found" }` (`habit.js:706`)
  - `500 Internal Server Error`: `{ "message": "Failed to update archive status" }` (`habit.js:719`)

---

#### `DELETE /api/habits/:id`
- **Source**: `Back-end/routes/habit.js:724-735`
- **Auth required**: Yes
- **Frontend usage**: `Front-end/react-app/src/pages/HabitDetail.jsx:166`
- **Path Parameters**: `id` (`string`, Mongo ObjectId, required)
- **Request Body**: None
- **Success Response (`200 OK`)**:
  ```json
  {
    "message": "Habit deleted successfully",
    "id": "674c1b103c4d5e6f7a8b9c0e"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` (`authMiddleware.js:7,17`)
  - `404 Not Found`: `{ "message": "Habit not found" }` (`habit.js:728`)
  - `500 Internal Server Error`: `{ "message": "Server error deleting habit" }` (`habit.js:733`)

---

## 3. Data Models (As Returned by the API)

### 3.1 User
Defined in `Back-end/models/User.js:3-22`. The API never returns a full User document; it returns subsets depending on the auth endpoint:
- `POST /api/auth/register`:
  - `message`: `string`
  - `token`: `string` (JWT)
  - `email`: `string` (lowercased)
- `POST /api/auth/login`:
  - `token`: `string` (JWT)
  - `email`: `string`
  - `id`: `string` (MongoDB ObjectId)
- `GET /api/auth/me`:
  - `email`: `string`
  - `id`: `string` (MongoDB ObjectId)
- Stored fields not exposed directly on `/auth/*`: `password` (bcrypt hash), `streakFreezesAvailable` (`number`, default `2`, surfaced on habit endpoints), `lastFreezeResetDate` (`Date`, default `Date.now`), `createdAt`, `updatedAt`.

### 3.2 Habit
Defined in `Back-end/models/habit.js:3-58` and enriched by `Back-end/routes/habit.js`.

| Field | Type | Source | Present In |
| --- | --- | --- | --- |
| `_id` | `string` (ObjectId) | MongoDB | All habit object responses |
| `name` | `string` | Schema (`required`, `trim`) | All habit object responses |
| `description` | `string` | Schema (`default: ''`, `trim`) | All habit object responses |
| `completed` | `boolean` | Schema + overridden with `isCompletedToday` | All habit object responses |
| `streak` | `number` | Schema + overridden with `stats.currentStreak` | All habit object responses |
| `bestStreak` | `number` | Schema + overridden with `stats.bestStreak` | All habit object responses |
| `lastCompletedDate` | `string \| null` (ISO Date) | Schema (`default: null`) | All habit object responses |
| `entries` | `CheckInEntry[]` | Schema | All habit object responses |
| `targetType` | `'boolean' \| 'numeric'` | Schema (`default: 'boolean'`) | All habit object responses |
| `targetValue` | `number` | Schema (`default: 1`) | All habit object responses |
| `unit` | `string` | Schema (`default: 'times'`, `trim`) | All habit object responses |
| `category` | `'Career' \| 'Health' \| 'Fitness' \| 'Finance' \| 'Learning' \| 'General'` | Schema (`default: 'General'`) | All habit object responses |
| `color` | `string` | Schema (`default: '#8b7cff'`) | All habit object responses |
| `frequency` | `'daily' \| 'weekdays' \| 'weekends'` | Schema (`default: 'daily'`) | All habit object responses |
| `isArchived` | `boolean` | Schema (`default: false`) | All habit object responses |
| `userId` | `string` (ObjectId) | Schema (`ref: 'User'`) | All habit object responses |
| `createdAt` | `string` (ISO Date) | Mongoose `timestamps: true` | All habit object responses |
| `updatedAt` | `string` (ISO Date) | Mongoose `timestamps: true` | All habit object responses |
| `__v` | `number` | Mongoose version key | All habit object responses |
| `isCompletedToday` | `boolean` | Computed (`computeHabitStats`) | All habit object responses |
| `todayValue` | `number` | Computed (`computeHabitStats`) | All habit object responses |
| `totalCompletions` | `number` | Computed (`computeHabitStats`) | All habit object responses |
| `last7Days` | `Last7DayItem[]` | Computed (`computeHabitStats`) | All habit object responses |
| `habitStrength` | `number` (0–100) | Computed (`computeHabitStats`) | All habit object responses |
| `strengthLevel` | `'Forming 🌱' \| 'Developing 🌿' \| 'Strong 🌳' \| 'Unbreakable 💎'` | Computed (`computeHabitStats`) | All habit object responses |
| `canFreezeYesterday` | `boolean` | Computed (`computeHabitStats`) | `GET /habits`, `GET /habits/:id`, `POST /habits/:id/freeze` (hardcoded `false`) |
| `completionRate30` | `number` (0–100) | Computed (`computeHabitStats`) | `GET /habits/:id`, `PATCH /toggle`, `PATCH /progress` |
| `dayOfWeekStats` | `{ Mon, Tue, Wed, Thu, Fri, Sat, Sun }` (`number` each) | Computed (`GET /habits/:id`) | `GET /habits/:id` only |
| `streakFreezesAvailable` | `number` | `User.streakFreezesAvailable` | Top-level in `GET /habits`; inside habit object in `GET /habits/:id` and `POST /habits/:id/freeze` |

`Last7DayItem` shape (`Back-end/routes/habit.js:183-188`):
- `dateStr`: `string` (`'YYYY-MM-DD'`)
- `completed`: `boolean`
- `isFreeze`: `boolean`
- `isScheduled`: `boolean`

### 3.3 Check-in / Completion (`entries[]` subdocument)
Defined in `Back-end/models/habit.js:10-18`.

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | `string` (ObjectId) | Auto-generated Mongoose subdocument `_id` |
| `date` | `string` (ISO Date) | Required in schema |
| `dateStr` | `string \| undefined` | Optional in schema; `'YYYY-MM-DD'` populated by `/toggle`, `/progress`, `/freeze` |
| `note` | `string` | Default `''` |
| `value` | `number` | Default `1` (`targetValue` on toggle/freeze, incremental on `/progress`) |
| `isFreeze` | `boolean` | Default `false` (`true` when created by `POST /habits/:id/freeze`) |

### 3.4 Note
- There is **no** separate Note model or note endpoint.
- Notes are stored as `entries[i].note` (`string`, default `""`).
- Currently only writable when completing a habit via `PATCH /api/habits/:id/toggle` (`{ note }`) or implicitly set to `'Streak Protected ❄️'` by `POST /api/habits/:id/freeze`.

### 3.5 Freezes
- There is **no** separate Freeze model or `/freezes` endpoint.
- Represented across three places:
  1. `User.streakFreezesAvailable` (`number`, default `2`, monthly reset on `GET /habits`, `GET /habits/:id`, `POST /habits/:id/freeze`).
  2. `habit.canFreezeYesterday` (`boolean`) indicating eligibility on the previous scheduled day.
  3. Freeze check-in entry in `habit.entries[]` with `isFreeze: true`, `note: 'Streak Protected ❄️'`, `value: habit.targetValue || 1`.

### 3.6 Achievements / Badges (`GET /api/habits/badges`)
Defined in `Back-end/utils/badgeEngine.js:5-161` (computed dynamically, not stored in MongoDB).

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | One of: `first_step`, `spark`, `momentum`, `iron_will`, `habit_master`, `century_club`, `dedication`, `centurion`, `renaissance`, `multitasker` |
| `title` | `string` | Display name |
| `description` | `string` | Unlock condition summary |
| `icon` | `string` | Emoji character |
| `category` | `'milestone' \| 'streak' \| 'variety'` | Badge grouping |
| `maxProgress` | `number` | Target threshold (`1`, `3`, `7`, `14`, `25`, `30`, `100`, `4`) |
| `progress` | `number` | Current progress clamped to `[0, maxProgress]` |
| `unlocked` | `boolean` | Whether `progress >= maxProgress` condition is met |

---

## 4. Backend vs Frontend Computations

### Computed by the Backend
All core per-habit statistics and gamification states are calculated in `Back-end/routes/habit.js:92-248` (`computeHabitStats`) and `Back-end/utils/badgeEngine.js:88-161` (`computeUserBadges`):
- **`streak` / `currentStreak`**: Counts consecutive scheduled completed/frozen days ending on today (if completed today), or on the previous scheduled day (grace period if today is scheduled and not yet completed), or on the most recent scheduled day before today (if today is a rest day). For numeric habits, an entry counts only if `entry.isFreeze || (entry.value || 0) >= (habit.targetValue || 1)`.
- **`bestStreak`**: `Math.max(habit.bestStreak || 0, maxStreakFromSortedEntries, currentStreak)` (`habit.js:174`).
- **`habitStrength` & `strengthLevel`**: 60-day recency-weighted consistency (`habit.js:209-229`). Last 14 days (`i < 14`) have weight `2`; days `14..59` have weight `1`. Divides earned points by max scheduled points (fallback `74` if 0), rounded and capped at `100`. Maps to `Forming 🌱` (<25), `Developing 🌿` (25–49), `Strong 🌳` (50–74), `Unbreakable 💎` (≥75).
- **`completionRate30`** (30-day consistency): Completions in the last 30 days divided by scheduled days in the last 30 days (fallback `30`), rounded and capped at `100` (`habit.js:192-206`).
- **`totalCompletions`**: `dateSet.size` (`habit.js:241`) — count of unique dates meeting completion/target/freeze criteria.
- **`isCompletedToday` / `completed` & `todayValue`**: Derived from today's entry in `dateSet` / `entryMap`.
- **`last7Days`**: 7-day history with `dateStr`, `completed`, `isFreeze`, `isScheduled`.
- **`canFreezeYesterday`**: True iff the last scheduled day prior to today has no completed entry AND the scheduled day immediately before that DOES have a completed entry (`habit.js:232-234`).
- **`streakFreezesAvailable`**: Monthly reset check & decrement (`habit.js:75-89,672`).
- **`dayOfWeekStats` & `/api/habits/analytics`**: Entry counts grouped by weekday, last 6 months, and category.
- **Achievements (`badges`)**: All 10 badge `progress` and `unlocked` states (`badgeEngine.js:88-161`).

### Computed by the Frontend
- **Dashboard Summary Banner** (`Front-end/react-app/src/pages/HabitTracker.jsx:202-210`):
  - `total`: `habits.length` (within current active or archived list)
  - `completedToday`: count of habits where `h.isCompletedToday` is truthy
  - `longestStreak`: `Math.max(..., h.streak || 0)` across fetched habits
  - `bestAllTime`: `Math.max(..., h.bestStreak || 0)` (computed in `useMemo`, not currently rendered in JSX)
  - `percentDone`: `total > 0 ? Math.round((completedToday / total) * 100) : 0`
- **Search & Category Filtering** (`HabitTracker.jsx:192-199`): Client-side filtering of `habits` by `search` (on `name` and `description`) and `selectedCategory`.
- **Optimistic UI State** (`HabitTracker.jsx:115-129, 159-170`):
  - On toggle: optimistically flips `isCompletedToday`/`completed`, sets `todayValue`, increments/decrements `streak` by `1`, and updates `bestStreak`; replaced by server response upon completion.
  - On numeric step: optimistically updates `todayValue` and `isCompletedToday`/`completed` (`nextVal >= targetVal`); replaced by server response.
- **Numeric Progress Percentage & Completion Fallback** (`Front-end/react-app/src/components/Habit.jsx:50,94-96`):
  - `isDone = habit.isCompletedToday || (isNumeric && currentVal >= targetVal)`
  - `numericPercent = Math.min(100, Math.round((currentVal / targetVal) * 100))`
- **Badge Summary UI** (`Front-end/react-app/src/components/BadgeModal.jsx:31-32,56-58`): `unlockedCount`, `totalCount`, and `percent = Math.round((badge.progress / badge.maxProgress) * 100)`.
- **Day-of-Week Chart Scaling** (`Front-end/react-app/src/components/AnalyticsChart.jsx:9-11,27-28`): `maxVal`, `totalCheckins`, `heightPercent`.
- **Heatmap Calendar & Cell States** (`Front-end/react-app/src/components/ContributionGrid.jsx:12-92`): Builds the 52+ week grid for the browser's current year, computes `isScheduled`, `isToday`, `isFuture`, `inYear`, and determines `isDone = !!entry` by matching `e.dateStr` (preferred) or browser-local `e.date`.

---

## 5. Date & Timezone Handling for Check-ins

- **Server-side Date Formatting (`toDateStr`, `Back-end/routes/habit.js:12-20`)**:
  - Converts any `dateInput` via `new Date(dateInput)` and formats `YYYY-MM-DD` using **server local timezone** (`getFullYear()`, `getMonth()`, `getDate()`).
  - **`VERIFY`**: Passing a date-only string such as `"2026-12-01"` into `new Date("2026-12-01")` parses as **UTC midnight** in JavaScript; on servers west of UTC, `toDateStr` shifts the date backward by 1 day, whereas `isScheduledDay("2026-12-01", ...)` (`habit.js:34-36`) splits the string and constructs **server local midnight** (`new Date(y, m - 1, day)`).
- **Which Clock Is Used**:
  - `GET /api/habits`, `GET /api/habits/:id`, `POST /api/habits`, `PUT /api/habits/:id`, and `POST /api/habits/:id/freeze` always evaluate `"today"` using the **server's** `new Date()` and local timezone (`habit.js:79,92,646`).
  - `PATCH /api/habits/:id/toggle` (`habit.js:513`) and `PATCH /api/habits/:id/progress` (`habit.js:575`) accept an optional `req.body.date`, defaulting to server `new Date()`.
  - **Frontend behavior**: Neither `HabitTracker.jsx` (`lines 134, 173`) nor `HabitDetail.jsx` (`line 91`) sends `date` in the request body. (Note: `ContributionGrid.jsx:103` invokes `onComplete(noteInput, selectedDay.date)`, passing a 2nd argument, but `HabitDetail.jsx:71` defines `handleToggleToday = async (note = '')` and ignores the 2nd argument.) Consequently, **all check-ins currently rely on the server's clock and local timezone**.
- **Analytics & Freeze Dates**:
  - `GET /api/habits/analytics` (`habit.js:326-336`) and `GET /api/habits/:id` `dayOfWeekStats` (`habit.js:370-376`) group by `new Date(entry.date)` in **server local timezone**, ignoring `entry.dateStr`.
  - `POST /api/habits/:id/freeze` stores `date: new Date(y, m - 1, d)` (server local midnight) alongside `dateStr` (`habit.js:660-665`).
  - Frontend `ContributionGrid.jsx:16-28` prefers `entry.dateStr` (timezone-stable), while `HabitDetail.jsx:370,380` sorts and renders `new Date(entry.date)` in the **browser's local timezone**. If server and client timezones differ, `ContributionGrid` and `Recent History & Notes` in `HabitDetail` can display different dates for the same check-in.

---