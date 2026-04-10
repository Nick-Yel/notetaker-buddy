# Notetaker Buddy — Project Reference

## What It Is
A multi-user voice diary + AI summarizer + Google Calendar sync app. Users register/login, record audio, get AI summaries, and push schedule items to their own Google Calendar.

## Stack
- **Frontend**: React 18, React Router v6, Axios, Socket.io-client, Vite — runs on `localhost:5173`
- **Backend**: Node.js, Express, Socket.io, pg (PostgreSQL), Anthropic SDK, Google APIs — runs on `localhost:3002`
- **Auth**: JWT (7-day tokens), bcrypt password hashing

## Folder Structure
```
notetaker-buddy/
├── client/src/
│   ├── context/AuthContext.jsx   # JWT auth state, login/register/logout
│   ├── pages/                    # Dashboard, DiaryPage, RecordPage, SettingsPage, LoginPage
│   ├── components/               # AudioRecorder, CalendarWidget, DiaryEntry, Navbar, SchedulePanel, PermissionGuard
│   ├── hooks/useSocket.js        # Socket singleton — recreated on token change
│   └── utils/api.js              # Axios instance (auto-attaches JWT, redirects on 401)
├── server/
│   ├── middleware/auth.js        # JWT verify → req.user = { id, email, name }
│   ├── routes/
│   │   ├── auth.js               # POST /register, POST /login, GET /me
│   │   ├── diary.js              # CRUD — all queries WHERE user_id = req.user.id
│   │   ├── audio.js              # Upload/transcribe/delete — user-scoped
│   │   ├── calendar.js           # Google OAuth per-user via state JWT, tokens per user
│   │   └── ai.js                 # Summarize + chat — user-scoped diary context
│   ├── services/                 # claude.js (Anthropic), googleCalendar.js
│   ├── db.js                     # pg Pool + initSchema()
│   ├── socket.js                 # JWT auth on connect; rooms: user:{id}, user:{id}:date:{date}
│   └── uploads/                  # Audio files (flat dir, UUID filenames)
└── .env.example
```

## API Routes
All routes except `/api/auth/*` and `/api/calendar/callback` require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/auth/register` | Create account → returns token |
| `POST` | `/api/auth/login` | Login → returns token |
| `GET`  | `/api/auth/me` | Verify token, return user |
| `*`    | `/api/diary` | CRUD diary entries (user-scoped) |
| `*`    | `/api/audio` | Upload/transcribe/delete audio |
| `*`    | `/api/calendar` | Google Calendar OAuth + events |
| `*`    | `/api/ai` | Claude summarize + chat |
| `GET`  | `/api/health` | Server health |

## Database (PostgreSQL)
**Connection**: `DATABASE_URL` env var. Schema auto-created on server start via `initSchema()`.

| Table | Key Columns |
|-------|------------|
| `users` | `id` (UUID PK), `email` (UNIQUE), `name`, `password_hash` |
| `diary_entries` | `id`, `user_id` (FK), `date` (DATE), `title`, `raw_transcript`, `summary`, `schedule_suggestions` (JSONB). UNIQUE(user_id, date) |
| `audio_recordings` | `id`, `user_id` (FK), `entry_id` (FK), `filename`, `duration` |
| `calendar_tokens` | `user_id` (PK/FK), `access_token`, `refresh_token`, `expiry_date` |

Audio files stored in `server/uploads/` (not in DB).

## Auth Flow
1. Register/login → server returns JWT
2. Client stores token in `localStorage`
3. Axios auto-attaches `Authorization: Bearer <token>` header
4. Socket.io sends `auth: { token }` on connect; server verifies JWT
5. 401 response → client clears token and redirects to `/login`

## Google Calendar OAuth (multi-user)
- `GET /api/calendar/auth-url` — generates Google URL with `state=jwt(userId)`
- `GET /api/calendar/callback` — verifies state JWT to identify user, saves tokens to `calendar_tokens` per user

## Socket Rooms
- `user:{userId}` — personal room, joined automatically on connect
- `user:{userId}:date:{date}` — date-specific room, joined via `join:date` event

## Environment Variables (`server/.env`)
```
ANTHROPIC_API_KEY=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3002/api/calendar/callback
JWT_SECRET=long_random_secret
DATABASE_URL=postgresql://user:password@localhost:5432/notetaker_buddy
PORT=3002
NODE_ENV=development
```

## Dev Commands
```bash
# Server (install first: cd server && npm install)
cd server && npm run dev

# Client
cd client && npm run dev
```

## Key Notes
- `diary_entries.schedule_suggestions` is JSONB (not TEXT) — no need to `JSON.parse()` in pg queries
- All socket events are user-scoped — no cross-user leakage
- JWT tokens expire in 7 days
- Password min length: 8 characters, bcrypt 12 rounds
