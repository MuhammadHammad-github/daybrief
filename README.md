# Daybrief

**Async daily standups for teams.** Everyone answers three questions (yesterday, today, blockers) when it suits them. The team reads one shared feed, and blockers show up before they cost a day.

**Live demo:** https://daybrief-xi.vercel.app

![Daybrief landing page](docs/landing.png)

## Features

- **Workspaces** with admin and member roles. Admins invite people by email, manage members and change settings.
- **Daily standups:** post yesterday, today and blockers. Browse past days, and see who is still to post.
- **Reminders** at a time you choose, in the workspace's timezone, for anyone who hasn't posted yet.
- **Weekly summary** every Monday at 09:00 local time: participation across weekdays, plus last week's blockers. Sent in-app and by email.
- **Notifications** for invites, reminders and summaries.
- **Accounts:** email verification, password reset by email, and sessions kept in sync across browser tabs.
- **Polished UI:** responsive layout, page slide transitions, accessible dialogs, and animations that respect the system's reduced-motion setting.

## Tech stack

| Part     | Tools |
| -------- | ----- |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript |
| Backend  | Express 5, TypeScript, Prisma 7, PostgreSQL, Nodemailer |
| Auth     | JWT in an httpOnly cookie, scrypt password hashing, rate limiting |
| Hosting  | Vercel (frontend), Render (API), Neon (Postgres), Brevo (SMTP) |

## How it works

```
Browser ──► Next.js (Vercel) ──/api/*──► Express API (Render) ──► PostgreSQL (Neon)
                                               │
                                               └──► SMTP (emails)
```

- **One origin for the browser.** Next.js forwards `/api/*` to the Express API. The browser only ever talks to the frontend's own domain, so the login cookie is first-party and no CORS setup is needed.
- **Email links are stateless.** Verification and password-reset links are signed tokens, each with its own signing key, so a link token can never be used as a login session. Reset links also expire once the password changes, so each works only once.
- **Scheduled jobs run inside the API.** Every 5 minutes the API checks which workspaces are due a reminder or summary. Before sending, it marks each one as sent in a single database update. That way an email goes out only once, even if more than one server is running.

## Project structure

```
backend/
  prisma/            schema and migrations
  src/
    index.ts         Express app and route mounting
    auth.ts          password hashing, session and email-link tokens
    routes/          auth, workspaces, invites, notifications
    reminders.ts     daily reminders and the scheduled-job loop
    summary.ts       weekly summary (also served to the Summary tab)
    email.ts         SMTP sending
  test/e2e.ts        end-to-end test against a running API and Mailpit
frontend/
  src/app/           pages: landing, login, workspaces, verify-email, reset-password
  src/components/    shared UI (logo, avatars, dialogs, icons)
  src/lib/           API client and site constants
```

## Running locally

**Requirements:** Node.js 22+ and Docker (for Postgres and a local mail inbox).

**1. Start Postgres and Mailpit**

```bash
docker run -d --name daybrief-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=standup -p 5432:5432 postgres:17
docker run -d --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit
```

Mailpit catches every email the app sends. Read them at http://localhost:8025.

**2. Start the API**

```bash
cd backend
cp .env.example .env         # then set JWT_SECRET (the command to generate one is in the file)
npm install
npx prisma migrate deploy    # create the tables
npx prisma generate          # generate the Prisma client
npm run dev                  # http://localhost:4000
```

**3. Start the frontend** (in a second terminal)

```bash
cd frontend
npm install
npm run dev                  # http://localhost:3000
```

The frontend expects the API at `http://localhost:4000`. To use a different address, set `API_URL`.

## Tests

```bash
cd backend
npm test             # unit tests
npm run test:e2e     # needs the API, Postgres and Mailpit running
```

The end-to-end test covers sign-up and email verification, password reset, invites (including re-inviting a former member), daily reminders and the weekly summary email. It checks the real emails in Mailpit, then deletes the data it created.

## Deployment

The repo is a monorepo: each host builds its own folder.

**Backend on Render** (Web Service, root directory `backend`)

- Build command: `npm ci --include=dev && npx prisma generate && npm run build`
- Start command: `npx prisma migrate deploy && npm start`
- Environment variables:
  - `DATABASE_URL`: use the direct (not pooled) connection string
  - `JWT_SECRET`
  - `NODE_ENV=production`
  - `APP_URL`: the frontend URL, used in email links
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`

**Frontend on Vercel** (root directory `frontend`)

- Environment variable: `API_URL`, the Render service URL with no trailing slash. It is read at build time, so redeploy after changing it.

**Keeping a free Render service awake:** free services sleep after 15 minutes without traffic, and reminders only go out while the server is awake. Point a free pinger such as [cron-job.org](https://cron-job.org) at `https://<your-api>.onrender.com/health` every 10 minutes.

## License

[MIT](LICENSE) © 2026 Muhammad Hammad
