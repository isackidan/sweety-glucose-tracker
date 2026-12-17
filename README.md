# Sweety

A blood glucose journal built with React, Express and PostgreSQL for the Kenpath junior full stack assignment.

## Project structure

```text
sweety/
├── frontend/                 React UI and Vite configuration
│   └── src/
├── backend/
│   ├── src/
│   │   ├── app.js            Express setup and dependency wiring
│   │   ├── index.js          Start HTTP server and serve production frontend
│   │   ├── routes/           URLs and HTTP methods
│   │   ├── controllers/      Read requests and send HTTP responses
│   │   ├── services/         Business rules and use cases
│   │   ├── repositories/     Parameterized PostgreSQL queries
│   │   ├── validators/       Input validation
│   │   ├── middleware/       Authentication and central error handling
│   │   ├── config/           PostgreSQL connection pool
│   │   ├── database/         Schema, migration and demo seed
│   │   └── utils/            Date/report helpers and application errors
│   └── test/                 Unit and real PostgreSQL API tests
├── .env.example
└── compose.yaml
```

Request flow: **route → controller → service → repository → PostgreSQL**.
For example, `POST /api/readings` reaches `reading.routes.js`, then the controller calls the service to validate the reading. The repository saves it for the authenticated user. The controller sends the result; expected errors go through the central error middleware. Express 5 forwards rejected async handlers to that middleware.

The backend receives its database and JWT secret through `createApp(db, secret)`, so importing the app does not start a server or open a database connection. Tests can supply an isolated database without changing production code. Repositories always scope patient queries by user ID.

## Development

Requires Node.js 22+, npm and Docker Compose, or an existing PostgreSQL installation.

Run the commands below from the repository root, which contains `package.json` and `compose.yaml`. If your terminal is in `backend` or `frontend`, run `cd ..` first. Copy `.env.example` only when setting up a new checkout, as copying it again replaces your saved local configuration.

The Docker database uses host port **5433** to avoid clashing with a system PostgreSQL server on 5432. The container itself listens on 5432. `POSTGRES_PORT`, `DATABASE_URL` and `TEST_DATABASE_URL` in `.env` must use the same host port.

```sh
npm install
cp .env.example .env
# Create a random local JWT secret without printing it:
node --input-type=module -e 'import {readFileSync,writeFileSync} from "node:fs"; import {randomBytes} from "node:crypto"; const text=readFileSync(".env","utf8"); writeFileSync(".env",text.replace(/^JWT_SECRET=.*$/m,"JWT_SECRET="+randomBytes(32).toString("hex")));'
docker compose up -d --wait db
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:5173. API: http://localhost:3001/api.

**The root `npm run dev` starts both the frontend and backend. Leave that terminal running while using the app.** This completes startup. Opening another terminal and starting the frontend again produces `Port 5173 is already in use`.

For subsequent starts, run these commands from the repository root:

```sh
docker compose up -d --wait db
npm run dev
```

To stop both app servers, press **Ctrl+C** in the terminal running the root command. The database continues running. Stop it separately with `docker compose stop db` when finished.

<details>
<summary>Alternative: run frontend and backend in two terminals</summary>

First stop the combined root dev command with Ctrl+C. Use the commands below instead of the root `npm run dev`.

Terminal 1, from the repository root:

```sh
npm run dev -w backend
```

Terminal 2, from the repository root:

```sh
npm run dev -w frontend
```

Stop each terminal with Ctrl+C when finished.

</details>

If using an existing PostgreSQL installation, create a database and set DATABASE_URL instead of running Docker.

Demo login: `demo@sweety.local` / `SweetyDemo123!`. Seed uses fictional readings, never real patient data. The seed adds missing demo slots without overwriting existing readings. It fills the complete previous calendar month and four example days in each of the 22 earlier months.

```sh
npm test # unit tests; database integration test skips without TEST_DATABASE_URL
TEST_DATABASE_URL=postgresql://sweety:sweety_local@127.0.0.1:5433/sweety npm test
npm run build
# Serve built client and API together on port 3001:
npm start
```

If startup reports `ECONNREFUSED`, start the PostgreSQL instance specified by `DATABASE_URL`, then run `npm run db:migrate` and restart the app. For the Docker setup above, start it with `docker compose up -d --wait db`.

### Troubleshooting setup

- **Address already in use** when Docker starts: choose a free host port, such as 5435. Set `POSTGRES_PORT=5435` and change both database URLs to use `127.0.0.1:5435`. Run `docker compose up -d --wait db` again and confirm it finishes successfully before migrating.
- **Password authentication failed** after Docker failed to start: check the database URL port. You may be connecting to a different PostgreSQL server. For this Docker setup the username is `sweety`, password is `sweety_local`, and database is `sweety`. Credentials on an existing Docker data volume are those used when it was first created.
- **Connection refused**: run `docker compose ps` and check that the database is healthy, then compare the host port with `DATABASE_URL`.
- **JWT_SECRET error**: run the secret-generation command above once in the project root.
- **Frontend port 5173 is in use**: an existing frontend is already running. Open http://localhost:5173 to use it, or press Ctrl+C in its existing terminal before restarting. If the root dev command is running, it already owns the frontend and backend.

After initial setup, start the app with `docker compose up -d --wait db`, then `npm run dev`. You can stop the database with `docker compose stop db`. Its volume keeps your data.

The frontend uses Tailwind CSS. Login and signup live in `frontend/src/auth/`. Adding, editing, deleting and reporting on readings lives in `frontend/src/readings/ReadingsPage.jsx`.

## API

- POST /api/auth/register: {name, email, password}
- POST /api/auth/login: {email, password}
- POST /api/auth/refresh: rotate the HttpOnly refresh cookie and issue a new access token
- GET /api/auth/me: restore the authenticated user
- POST /api/auth/logout: revoke the current session and clear its cookie
- GET /api/readings?date=YYYY-MM-DD&page=1&limit=20
- POST /api/readings: {date, slot, value}
- PUT /api/readings/:id: {date, slot, value}
- DELETE /api/readings/:id
- GET /api/reports?date=YYYY-MM-DD

Browser requests use an HttpOnly, SameSite=Strict JWT cookie (Secure in production). API clients may use `Authorization: Bearer <token>`. Cookie-authenticated writes require a trusted Origin matching the configured CLIENT_ORIGINS (or CLIENT_ORIGIN) and JSON content. Development additionally permits only localhost/127.0.0.1 on ports 5173/5174. Production uses only configured origins. Vite uses strict port 5173 so a second dev server fails visibly instead of silently choosing another port. Configure CLIENT_ORIGINS to the actual frontend origins, including when serving the production build. JWT signatures, issuer, audience, expiry and an active PostgreSQL session are checked on every authenticated request. Slots: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`. Reports return daily, month-to-date and previous-month summaries. Reading IDs are scoped to the authenticated user. Database constraints enforce integer values and one reading per slot per user per day, including concurrent requests.

Monthly history endpoint: `GET /api/reports/history?from=2026-03&to=2026-04`. Both selected months are included.

The month-to-date trend chart plots the average for each day with readings up to the selected date. Expand “View daily averages” for the dates, exact averages and reading counts.

Recent readings lists the latest five entries across dates. Expand **Daily readings** for every reading on the selected date. **Report history** compares up to 24 months and shows a row even when a month is empty. The current month is partial. **Print / Save PDF** opens the browser print dialog for the report table.

## Notes

- PostgreSQL is used because the assignment explicitly requires it despite the MERN wording.
- APP_TIMEZONE (default Asia/Kolkata) defines today for future-date validation. Dates are calendar dates, not timestamps.
- Monthly means the full month before the selected date's month. Average is rounded to one decimal; count is zero and min/max/average are null for empty reports.
- Four fixed slots plus a unique constraint guarantee at most four daily readings. On conflict the API explains the duplicate slot.
- Passwords are hashed with bcrypt (bcryptjs). Password length is 8–72 UTF-8 bytes. Access JWTs expire after 15 minutes. An opaque refresh token rotates atomically on each use and is stored only as a SHA-256 hash in PostgreSQL. Refreshing does not extend the absolute 8-hour session. The frontend performs one shared refresh request and retries a protected request once after a 401. JWT sessions expire after 8 hours. The browser restores the user through `/api/auth/me` after reload. Logout deletes the current PostgreSQL session, so replaying its old JWT is rejected. Other devices remain logged in. Run `npm run db:migrate` after this auth upgrade; old tokens require a new login. Expired session rows can be periodically deleted. OAuth, email verification and password reset are future work; this is a custom Express/PostgreSQL flow, not Supabase Auth.
- No clinical interpretation or treatment advice is provided. Values and records are patient-entered.
- With more time: password reset, email verification, accessibility testing, migrations with version tracking, broader browser testing and deployment.

## Submission checklist

- [x] Verify API registration/login, ownership, CRUD and reports against local PostgreSQL.
- [x] Run tests and production build.
- [x] Capture screenshots of login, daily readings and reports using demo data.
- [x] Push regular commits to a public GitHub repository.
- [ ] Reply to the original email with repository and screenshots by 19 December 2026.

Integration tests create an isolated temporary schema and drop it afterward; use a local test database with schema creation permission. CI runs the full tests against PostgreSQL. Browser smoke checks cover demo login, required-value feedback and editing with report updates.

## Screenshots

![Login](screenshots/login.jpg)

![Daily readings and reports](screenshots/dashboard.jpg)

Signup with an existing email returns 409: “This email is already registered. Please log in or use another email.” Login with an existing email and correct password succeeds. An initial 401 from `/auth/me` while signed out is expected; 403 indicates a blocked origin. Tokens require login again when the session reaches eight hours.
