# SkillSwap

**Learn Something. Teach Something. Exchange Everything.**

SkillSwap is a full-stack, peer-to-peer skill exchange and learning ecosystem combining the course discovery of Coursera, the creative craft of Skillshare, and the clean interface discipline of Linear and Notion.

---

## Runtime & Stack Note

Node.js / npm and PostgreSQL are not currently installed on this machine, while **Deno 2.9.9** (with TypeScript 6 and built-in `node:sqlite` + `node:crypto`) is available. To make SkillSwap immediately runnable with zero external installs, it is built with:

- **Backend:** TypeScript on Deno 2.9 (`Deno.serve` + Express-style `Router`, middleware, error handling)
- **Database:** SQLite (`node:sqlite`, WAL mode, foreign keys enforced) using standard relational SQL that maps 1:1 to PostgreSQL
- **Auth & Security:** `scrypt` per-user salted password hashing, HS256 JWT tokens in `HttpOnly; SameSite=Lax` cookies (+ Bearer header), rate limiting on `/api/auth/*`, CSP & security headers, parameterized SQL queries, validated file uploads
- **Frontend:** Responsive SPA with History API routing, modular ES modules, custom EdTech design-system CSS, Lucide-style crisp inline SVG icons, and safe HTML escaping

---

## Quick Start

```powershell
cd C:\Users\gursi\.gemini\antigravity\scratch\skillswap
deno task start
```

Then open **http://127.0.0.1:8000** in your browser.

### Demo Account (seeded automatically on first run)
- **Email:** `maya@skillswap.org`
- **Password:** `SkillSwap2026!`

You can also click **Use Demo** on `/login` or register a brand-new account on `/register`.

### Type-Check & Automated Tests
```powershell
deno task check
deno task test
```

---

## Database Schema (14 Core Entities + Password Resets)

1. `users` — member accounts, profiles, bio, location, mentorship availability
2. `user_skills` — dual `teach` and `learn` skills per member with proficiency & category
3. `courses` — published/draft courses with difficulty, duration, objectives, rating stats
4. `course_modules` — ordered modules belonging to a course
5. `lessons` — ordered video/PDF/article/quiz lessons inside a module
6. `enrolments` — course enrolments with `completed_lesson_ids` & `progress_percent`
7. `skill_exchange_requests` — peer barter proposals (`pending`, `accepted`, `in_progress`, `completed`, `rejected`, `cancelled`)
8. `exchange_matches` — cached/suggested mutual skill pairs & scores
9. `roadmaps` — structured multi-stage learning paths with topic definitions
10. `roadmap_progress` — per-user completed topic IDs
11. `doubt_sessions` — 1:1 mentor bookings (`requested`, `confirmed`, `completed`, `cancelled`)
12. `reviews` — course and member reviews & star ratings
13. `notifications` — in-app activity alerts for exchanges, sessions, messages & enrolments
14. `messages` — direct peer messaging threads
15. `password_resets` — expiring one-time password reset tokens

---

## Folder Structure

```
skillswap/
├── deno.json                  # Tasks & TypeScript compiler config
├── .env.example               # Environment variables template
├── server/
│   ├── main.ts                # Entry point, static file & SPA server
│   ├── config.ts              # Env config & persisted CSPRNG JWT secret
│   ├── db/                    # database.ts, schema.ts, seed.ts
│   ├── middleware/auth.ts     # Cookie/Bearer JWT resolver & requireAuth
│   ├── utils/                 # security.ts, validation.ts, http.ts
│   └── routes/                # auth, users, courses, exchanges, roadmaps,
│                              # sessions, messages, notifications, dashboard, uploads
├── public/
│   ├── index.html             # SPA shell
│   ├── styles/                # tokens.css, base.css, app.css
│   ├── assets/                # Editorial course thumbnails
│   └── js/
│       ├── app.js, api.js, icons.js, store.js, ui.js
│       └── pages/             # landing, auth, about, explore, courseDetail,
│                              # courseEditor, marketplace, roadmaps, sessions,
│                              # dashboard, messages, profile
└── tests/api_test.ts          # End-to-end API & security test suite
```

---

## Future Integrations (Architecture Ready)
- **Google OAuth:** Wire `GOOGLE_CLIENT_ID` on `/api/auth/google`
- **Cloudinary / S3 Storage:** Swap local `data/uploads/` writer in `server/routes/uploads.ts`
- **Transactional Email (SMTP / Resend):** Send password reset tokens & exchange notifications from `auth.ts` / `exchanges.ts`
- **Video Conferencing & Calendar:** Replace generated `meet.skillswap.org/room/...` links in `sessions.ts` with LiveKit/Jitsi/Google Meet & `.ics` invites
