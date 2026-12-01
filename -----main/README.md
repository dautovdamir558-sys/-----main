# MamanBol local application

## Payment and subscription mode

The default `PAYMENT_PROVIDER=test` mode does not charge a card and never enables Premium. It creates a pending payment only, so it can be tested safely. No fake payment success or Premium unlock is implemented.

Before production, choose a provider only after verification in an official Kazakhstan merchant account. Kaspi or another provider's public documentation must provide the exact checkout API, server webhook format, signature verification, idempotency rules, refund API, and recurring-payment support. Then set `PAYMENT_PROVIDER`, `PAYMENT_API_KEY`, and `PAYMENT_WEBHOOK_SECRET`. The generic signed webhook endpoint is `POST /api/payments/webhook` with `x-mamanbol-signature: HMAC-SHA256(JSON body, PAYMENT_WEBHOOK_SECRET)`. A provider must be adapted in the backend because a single provider-neutral webhook body is not an official provider integration.

Official Kaspi Pay availability confirmed only as a merchant sign-in and legal-entity registration service on <https://pay.kaspi.kz>; public API endpoints, signatures, and recurring-payment contract were not available in this workspace. Therefore no Kaspi API request, fake redirect, or fake payment confirmation is included.

## Monetization API

- `GET /api/plans` returns the active Free, Monthly and Yearly plan settings.
- `POST /api/subscriptions/checkout` creates an idempotent pending payment/subscription. With `PAYMENT_PROVIDER=test`, it never charges or activates Premium.
- `GET /api/payments` shows the signed-in user's payment history.
- `GET /api/subscriptions` expires old subscriptions and returns the active subscription and cancellation status.
- `POST /api/subscriptions/:id/cancel` prevents pending charges or schedules period-end cancellation.
- `/api/payments/webhook` accepts only signed provider events. A `paid` event activates Premium; duplicate `paid` events are ignored; test-provider `paid` events are rejected.
- Admin APIs at `/api/admin/plans`, `/api/admin/payments`, `/api/admin/subscriptions` and the subscription status route manage tariff and billing state. Admin cannot activate a subscription without a recorded `paid` payment.

## Account and admin

- `PUT /api/profile` updates server-backed name, phone, avatar URL, grade and interests for the signed-in user.
- `POST /api/auth/password` requires the current password and writes only a bcrypt hash for the new password.
- `/api/admin/users` lists users; `PATCH /api/admin/users/:id` updates name, role or account status.
- Ordinary users receive `403` from `/api/admin/*`, and admin routes never trust browser role values.
- `active`/`disabled` account status is checked during login.

## Shop

- `GET /api/books` supports `category` and `search`; `GET /api/books/:id` returns one active book.
- Authenticated carts use `GET|PUT /api/cart`. Stock and quantity are validated before checkout.
- `POST /api/orders` creates an idempotent pending order, decrements paper-book stock, and stores order items.
- `GET /api/orders` shows the signed-in user's order history.
- Admin APIs add, update, deactivate and restore book catalog records and manage order status.
- E-books are served only by `GET /api/digital-books/:bookId/download` after a matching paid order exists.
- Store only files you own or have written permission to distribute. `digital_file_path` must remain inside the project and must never expose an arbitrary public download path.

## Final audit

The project passed:

- JavaScript syntax checks for `server.js` and `script.js`.
- Node API smoke tests for registration, login, profile, password change, password reset, test results, admin authorization, cart/order, plan and payment test mode.
- HTTP checks for all primary HTML pages and static assets.
- Unknown routes return the `404.html` page.
- The health endpoint returns `200`.

Production limitations remain:

- `PAYMENT_PROVIDER=test` does not charge and does not activate Premium.
- Email delivery is not configured. Password reset tokens are returned only in development test mode.
- Ad and review administration endpoints exist, but publishing operational content requires a real provider and moderator workflow.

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

Premium tests require an administrator-activated active subscription. `POST /api/subscriptions` creates a pending request, `GET /api/subscriptions` returns the active status, and `/api/admin/subscriptions/:id/status` activates or expires it.

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/auth/password-reset` and `/verification/*` return safe local-development responses; email delivery and verification tokens are not configured.
- Authenticated user: `GET|PUT /api/profile`, `GET|POST /api/tests`, `GET|POST /api/favorites`, `DELETE /api/favorites/:itemId`, `GET /api/lessons`, `PUT /api/lessons/:lessonId`, `GET|PUT /api/plan`
- `POST /api/contact` accepts public contact-form submissions. Administrators can `GET /api/admin/contacts` and update message status.
- `POST /api/chat` returns a deterministic, local Kazakh response. It does not call an external AI service.
- `GET /api/plans` exposes active tariff prices; authenticated users can create idempotent `POST /api/subscriptions/checkout` requests and view `GET /api/payments`.
- `POST /api/subscriptions/:id/cancel` cancels a pending request or schedules an active-period cancellation.
- `POST /api/payments/webhook` activates Premium only after a validated signed provider event; real-provider API adaptation and the official webhook contract are required.
- Administrator only: `GET /api/admin/stats` and CRUD at `/api/admin/content/:collection` for `career`, `lesson`, `news`, `test`, and `partner`.

JSON errors include a `message`; protected routes return `401` when signed out and admin routes return `403` for non-admins. API inputs are validated, SQL is parameterized, and auth/contact routes are rate-limited.

## Tests

Run the API smoke test with:

```powershell
npm test
```

It exercises health, registration/session, role protection, administrator login, and content creation against a disposable local SQLite database.
