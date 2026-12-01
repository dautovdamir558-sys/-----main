# MamanBol local application

This project keeps the existing static HTML, CSS, and browser JavaScript and adds a local Express + SQLite backend. The backend uses `better-sqlite3` (a native Node addon with Windows prebuilt binaries where available), `bcryptjs` for bcrypt password hashes, and server-side `express-session` sessions. The default session store is Express's in-memory store and is intended for local development only.

## Run on Windows

1. Install Node.js 18 or newer.
2. In PowerShell, from this project directory:

   ```powershell
   Copy-Item .env.example .env
   npm install
   npm start
   ```

3. Open <http://localhost:3000/>. The database is created at `.data/mamanbol.sqlite`.

If `better-sqlite3` cannot find a prebuilt binary for your Node.js version, use a supported Node LTS release or install the Windows C++ Build Tools and retry `npm install`. The database path can be changed with `DATABASE_PATH`.

For local use, an unpredictable session secret is generated at startup if `SESSION_SECRET` is unset, so sessions expire when the process restarts. Set a long, random `SESSION_SECRET` before deployment. Set `SESSION_COOKIE_SECURE=true` and use HTTPS in production. Do not use the in-memory session store or the example administrator credentials in production.

## Administrator bootstrap

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before first start. The password must be at least 12 characters. On startup that account is created or promoted to the admin role and its password is set from the environment. Leave both variables unset to disable bootstrap. Public registration permits only `student`, `parent`, and `teacher`; users cannot self-assign admin.

The existing `admin.html` remains a local browser demo. The secured server APIs are available to an authenticated administrator under `/api/admin`; they do not make that demo page a protected content-management UI.

## API overview

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/auth/password-reset` and `/verification/*` return safe local-development responses; email delivery and verification tokens are not configured.
- Authenticated user: `GET|PUT /api/profile`, `GET|POST /api/tests`, `GET|POST /api/favorites`, `DELETE /api/favorites/:itemId`, `GET /api/lessons`, `PUT /api/lessons/:lessonId`, `GET|PUT /api/plan`
- `POST /api/contact` accepts public contact-form submissions. Administrators can `GET /api/admin/contacts` and update message status.
- `POST /api/chat` returns a deterministic, local Kazakh response. It does not call an external AI service.
- Administrator only: `GET /api/admin/stats` and CRUD at `/api/admin/content/:collection` for `career`, `lesson`, `news`, `test`, and `partner`.

JSON errors include a `message`; protected routes return `401` when signed out and admin routes return `403` for non-admins. API inputs are validated, SQL is parameterized, and auth/contact routes are rate-limited.

## Tests

Run the API smoke test with:

```powershell
npm test
```

It exercises health, registration/session, role protection, administrator login, and content creation against a disposable local SQLite database.
