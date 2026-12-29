# FindBack - Smart Lost and Found

Report lost and found items, match them automatically, verify ownership claims and track handovers.

**Stack:** React + React Router (frontend), Node.js + Express (backend), MySQL or MariaDB (database). One server runs both.

## Run it

You need Node.js 20.19 or newer and MySQL (for example the one in XAMPP - start it first).

```bash
npm install
copy .env.example .env     # macOS/Linux: cp .env.example .env
# edit .env: set JWT_SECRET, ADMIN_PASSWORD and your MySQL login
npm run dev
```

Open http://localhost:5050. The database, tables, default categories and the first super admin are created on first start. Log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

| Command | What it does |
|---|---|
| `npm run dev` | Development server (restarts on server changes) |
| `npm run build` then `npm start` | Production |
| `npm test` | End-to-end API tests. Uses and then drops a separate `smart_lost_found_test` database |

## How it works

1. A user reports a lost or found item. It starts as **pending**.
2. An administrator approves it. Approved reports are public, and matching runs.
3. The owner of a lost item gets a match notification and **claims** the found item with proof.
4. An administrator compares the proof with the finder's private detail and approves or rejects.
5. After approval, both sides see each other's contact details.
6. The finder or an administrator marks it **returned**.

## Roles

| Role | Can do |
|---|---|
| User | Report, search, view matches, claim, track claims, notifications, profile |
| Admin | All of the above, plus reports, claims, matches, categories, notices, analytics, and managing normal users |
| Super Admin | All of the above, plus managing admins and changing roles |

## Matching

Each approved report is compared with approved reports of the other type:

| Field | Weight |
|---|---|
| Name | 25 |
| Description | 20 |
| Category | 15 |
| Color, brand, location, date | 10 each |

Common synonyms (phone/mobile, bag/backpack) and small spelling mistakes are handled. A color or brand missing on either side is ignored. A score of 40+ is saved: **High** 75+, **Medium** 55+, otherwise **Low**. Location matching compares place names as text; it does not use GPS.

The same scoring detects duplicate reports: your own near-identical report triggers a warning, and admins see "possible duplicate" on others.

### Optional AI description matching

Set `AI_MATCHING="true"` and `ANTHROPIC_API_KEY` in `.env`. Claude then scores the description similarity for plausible pairs (at most 10 per approval). Item names, brands, colors and descriptions are sent to Anthropic, and each call costs money. If a call fails, the normal text score is used.

## Email

Set the `SMTP_*` values to send notifications by email. With `SMTP_HOST` empty, emails are printed in the terminal.

## Project structure

```
server.js              starts the API and the website
database.sql           database creation script (also run automatically)
src/
  pages/               screens (pages/admin for the admin area)
  components/          common/ and layout/
  services/api.js      all calls to the backend
  context/  hooks/     login state, data loading
  server/
    app.js             mounts the routes
    routes/            URL -> controller
    controllers/       the logic
    middleware/        JWT and roles, uploads, errors
    config/            database connection and first-run setup
    utils/             matching, AI, notifications, input checks
uploads/               item photos (public) and claim proofs (private)
tests/api.test.js
```

## API

All routes start with `/api`. Everything except register and login needs `Authorization: Bearer <token>`. `:type` is `lost` or `found`.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `PUT /auth/password` |
| Items | `GET, POST /items/:type`, `GET /items/:type/mine`, `GET, PUT, DELETE /items/:type/:id` |
| Claims | `GET, POST /claims`, `DELETE /claims/:id`, `GET /claims/:id/proof`, `PUT /claims/:id/return` |
| General | `GET /categories`, `GET /dashboard`, `GET /matches`, `GET /notifications`, `PUT /notifications/read-all`, `PUT /notifications/:id/read`, `DELETE /notifications/:id` |
| Admin | `GET /admin/stats`, `/admin/users`, `/admin/categories`, `/admin/reports/:type`, `/admin/matches`, `/admin/claims`, `/admin/notifications`, `/admin/returns` (see `src/server/routes/admin.js` for actions) |

Search parameters for `GET /items/:type`: `q`, `category`, `color`, `brand`, `location`, `from`, `to`, `status`, `sort`, `page`, `limit`.

## Security

bcrypt password hashing, JWT with server-side user check, role checks, login attempt limit, parameterized queries, server-side validation, image uploads checked by file content with a 3 MB limit, and private claim proofs.

## Before going live

- Use HTTPS, a dedicated MySQL user with a password, and a new `JWT_SECRET`.
- Uploads are stored on local disk, so use a host with persistent storage (not serverless hosting).
- The login limit is kept in memory and resets on restart. Behind a reverse proxy, set Express `trust proxy`.
