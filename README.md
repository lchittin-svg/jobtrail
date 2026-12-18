# JobTrail — Job Application Tracker

JobTrail is a full-stack MERN application that helps job seekers keep track of every role they apply for. Instead of juggling spreadsheets, emails and bookmarks, users log each application, move it through a simple pipeline (Wishlist → Applied → Interview → Offer / Rejected) and see at a glance how their search is going.

![Dashboard](docs/screenshots/05-dashboard.png)

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [AI development experience (Code0)](#ai-development-experience-code0)
- [Known limitations](#known-limitations)

## The problem

During a job search it is easy to lose track of where you applied, which stage each application is at, and what was said in the last conversation. JobTrail gives each user a private, searchable record of their applications with a status history, so they always know what to follow up on.

### Core user workflows

1. **Sign up / log in** – each user only ever sees their own data.
2. **Add an application** – company, position, status, location, salary, applied date, posting URL and notes.
3. **Track progress** – change the status as the process moves on; every change is recorded in a timeline.
4. **Find things quickly** – search, filter by status, sort and paginate from the dashboard.
5. **See the big picture** – counts per status and an interview rate.

## Features

**Authentication**

- Registration and login with hashed passwords (bcrypt) and JWT bearer tokens
- Session restored on page load; an expired or invalid token logs the user out automatically
- Rate limiting on the login and register endpoints
- Login errors don't reveal whether an email is registered

**Applications**

- Create, read, update and delete (CRUD) job applications
- Automatic status history, and `appliedAt` is filled in when an application moves to _Applied_
- Server-side search (company, position, location), status filter, sorting and pagination
- Filters are kept in the URL, so they survive a refresh and can be bookmarked
- Dashboard statistics computed with a MongoDB aggregation pipeline
- Interview rate counts any application that _ever_ reached interview or offer, even if it was later rejected

**Validation and error handling**

- Every request body and query string is validated with [Zod](https://zod.dev) before reaching a controller; unknown fields are rejected (so `user` can't be spoofed)
- Consistent error format: `{ "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }`
- Mongoose validation errors, invalid ids, duplicate keys and malformed JSON are mapped to proper 4xx responses
- Users get a 404 (not 403) for other users' records, so ids can't be probed
- The React forms validate as you type, show server-side field errors next to the right input, and every page has loading, empty and error states with a retry button

## Tech stack

| Layer           | Technology                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| Frontend        | React 19, React Router 7, Vite 8, plain CSS                                                          |
| Backend         | Node.js 22, Express 5                                                                                |
| Database        | MongoDB 7 with Mongoose 9                                                                            |
| Validation      | Zod 4                                                                                                |
| Auth & security | JSON Web Tokens, bcryptjs, Helmet, CORS, express-rate-limit                                          |
| Testing         | Node.js test runner + Supertest (API), Vitest + Testing Library (UI), Puppeteer (browser smoke test) |
| Tooling         | oxlint, nodemon, concurrently, Docker Compose, GitHub Actions CI                                     |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>pages + components]
    Ctx[AuthContext<br/>token + user]
    Api[api/client.js<br/>fetch wrapper]
    UI --> Ctx
    UI --> Api
  end
  Api -- "JSON over HTTP<br/>Authorization: Bearer" --> R
  subgraph Express API
    R[Routes] --> M[Middleware<br/>auth · validate]
    M --> C[Controllers]
    C --> Mo[Mongoose models]
    E[Error handler]
    C -. throws ApiError .-> E
  end
  Mo --> DB[(MongoDB)]
```

The backend follows a layered structure: **routes** declare endpoints and attach middleware, **middleware** handles authentication and Zod validation, **controllers** hold the request logic, and **models** define schemas, indexes and hooks. Controllers throw `ApiError`s; Express 5 forwards rejected promises to a single error handler, so no `try/catch` boilerplate is needed in route code.

```
jobtrail/
├── server/                     Express + MongoDB API
│   ├── src/
│   │   ├── app.js              Express app (no listen, so tests can import it)
│   │   ├── server.js           Connects to MongoDB and starts listening
│   │   ├── config/             env loading and DB connection
│   │   ├── models/             User, Application (status history hook, indexes)
│   │   ├── validators/         Zod schemas for bodies and query strings
│   │   ├── middleware/         requireAuth, validate, errorHandler
│   │   ├── controllers/        auth, applications
│   │   ├── routes/             /api/auth, /api/applications
│   │   └── utils/ApiError.js
│   ├── scripts/seed.js         Demo account with sample data
│   └── tests/                  API integration tests (real MongoDB)
├── client/                     React SPA (Vite)
│   └── src/
│       ├── api/                fetch wrapper + endpoint helpers
│       ├── context/            AuthContext
│       ├── hooks/              useAsync, useDebounce
│       ├── components/         Form, table, stats, layout, route guard…
│       ├── pages/              Auth, Dashboard, New, Application detail/edit
│       └── utils/              constants, formatting, client validation
├── e2e/smoke.mjs               Browser walkthrough of the main workflows
├── docs/screenshots/
├── .vscode/                    Tasks, debug configs, recommended extensions
├── api.http                    Ready-made API requests (REST Client)
├── scripts/setup-env.js        Creates server/.env on first run
├── docker-compose.yml          Local MongoDB
└── .github/workflows/ci.yml    Lint, test and build on every push
```

### Data model

```js
User        { name, email (unique, lower-case), password (bcrypt hash, never returned), timestamps }
Application { user → User, company, position,
              status: 'wishlist' | 'applied' | 'interview' | 'offer' | 'rejected',
              location, jobUrl, salary, appliedAt, notes,
              statusHistory: [{ status, changedAt }], timestamps }
```

A compound index on `{ user, status, updatedAt }` supports the dashboard's most common query (one user's applications, optionally by status, newest first).

## API reference

All application routes need an `Authorization: Bearer <token>` header.

| Method | Endpoint                  | Description                                                                                                                                      |
| ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/api/health`             | Health check                                                                                                                                     |
| POST   | `/api/auth/register`      | Create an account → `{ token, user }`                                                                                                            |
| POST   | `/api/auth/login`         | Log in → `{ token, user }`                                                                                                                       |
| GET    | `/api/auth/me`            | Current user                                                                                                                                     |
| GET    | `/api/applications`       | List. Query: `status`, `search`, `sort` (`updatedAt`, `createdAt`, `company`, `appliedAt`, prefix `-` for descending), `page`, `limit` (max 100) |
| POST   | `/api/applications`       | Create                                                                                                                                           |
| GET    | `/api/applications/stats` | `{ total, byStatus, responseRate }`                                                                                                              |
| GET    | `/api/applications/:id`   | Read one                                                                                                                                         |
| PATCH  | `/api/applications/:id`   | Partial update (send `""` to clear an optional field)                                                                                            |
| DELETE | `/api/applications/:id`   | Delete → `204`                                                                                                                                   |

Example validation error:

```http
POST /api/applications
{ "company": "", "status": "hired" }

HTTP/1.1 400 Bad Request
{
  "error": {
    "message": "Validation failed",
    "details": [
      { "field": "company", "message": "Company is required" },
      { "field": "position", "message": "Position is required" },
      { "field": "status", "message": "Status must be one of: wishlist, applied, interview, offer, rejected" }
    ]
  }
}
```

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 20 or newer (LTS recommended)
- MongoDB, one of:
  - **MongoDB Community Server** installed locally (on Windows the installer runs it as a service on port 27017), or
  - **Docker Desktop**, then `npm run mongo` (uses `docker-compose.yml`), or
  - a free **MongoDB Atlas** cluster (put its connection string in `server/.env`)
- [VS Code](https://code.visualstudio.com) (optional, but the project is set up for it)

### Run it from VS Code (Windows, macOS or Linux)

1. **File → Open Folder…** and choose the `jobtrail` folder. Accept the recommended extensions when prompted.
2. Open the terminal (**Ctrl + `**) and run the one-time setup. It installs all dependencies and creates `server/.env` with a random JWT secret:
   ```bash
   npm run setup
   ```
3. Make sure MongoDB is running (see prerequisites), then load the demo data:
   ```bash
   npm run seed        # demo login: demo@jobtrail.dev / password123
   ```
4. Start the app with **Ctrl + Shift + B** (the default build task, "Run app (API + React)"), or run `npm run dev`. Then open http://localhost:5173.

Everything is also available from **Terminal → Run Task…**: setup, start MongoDB (Docker), seed, run app, run tests.

**Debugging:** the **Run and Debug** panel (**Ctrl + Shift + D**) has:

| Configuration                    | What it does                                                 |
| -------------------------------- | ------------------------------------------------------------ |
| API: debug server                | Starts Express with breakpoints in `server/src`              |
| API: debug tests                 | Runs the API test suite under the debugger                   |
| Client: open in Chrome / Edge    | Starts Vite and opens the app with breakpoints in React code |
| Full stack (API + React in Edge) | Both of the above together                                   |

**Trying the API:** open `api.http` with the REST Client extension and click **Send Request** above each request.

### Run it from any terminal

```bash
git clone https://github.com/lchittin-svg/jobtrail.git
cd jobtrail
npm run setup          # install everything + create server/.env
npm run mongo          # only if you use Docker for MongoDB
npm run seed           # optional demo data
npm run dev            # API on :5000 and React app on :5173
```

### Configuration (`server/.env`)

| Variable         | Description                                        | Default                                   |
| ---------------- | -------------------------------------------------- | ----------------------------------------- |
| `PORT`           | API port                                           | `5000`                                    |
| `MONGO_URI`      | MongoDB connection string                          | required                                  |
| `MONGO_URI_TEST` | Database for `npm test` (name must end in `_test`) | `mongodb://127.0.0.1:27017/jobtrail_test` |
| `JWT_SECRET`     | Secret for signing tokens                          | required (generated by `npm run setup`)   |
| `JWT_EXPIRES_IN` | Token lifetime                                     | `7d`                                      |
| `CLIENT_ORIGIN`  | Allowed CORS origin                                | `http://localhost:5173`                   |

In development Vite proxies `/api` to the Express server, so no extra CORS setup is needed. For a production build run `npm run build` and serve `client/dist`, setting `VITE_API_URL` at build time if the API lives on another origin.

### Useful scripts (run from the project root)

| Command                             | Description                                       |
| ----------------------------------- | ------------------------------------------------- |
| `npm run setup`                     | Install all dependencies and create `server/.env` |
| `npm run dev`                       | Run API and React app together                    |
| `npm run server` / `npm run client` | Run only one side                                 |
| `npm run seed`                      | Reset the demo account and sample data            |
| `npm test`                          | API tests + UI tests                              |
| `npm run lint` / `npm run format`   | oxlint / Prettier                                 |
| `npm run build`                     | Production build of the React app                 |

**Troubleshooting:** `Failed to start server: connect ECONNREFUSED 127.0.0.1:27017` means MongoDB isn't running. Start the MongoDB service (Windows: _Services → MongoDB Server_), run `npm run mongo`, or point `MONGO_URI` at Atlas.

## Testing

```bash
npm test                     # API tests + UI tests
npm test --prefix server     # API integration tests only (needs MongoDB running)
npm test --prefix client     # component and validation tests
npm run lint                 # oxlint
npm run format               # Prettier
```

| Suite                                     | What it covers                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **API (29 tests)** `server/tests`         | Register/login/me, password hashing, duplicate email, token checks, CRUD, ownership isolation between users, search with regex characters, filtering, sorting, pagination, stats aggregation, status history, blank form fields, malformed JSON, unknown routes and ids. Runs against a real MongoDB database (`jobtrail_test`), which is dropped afterwards.                                              |
| **UI (8 tests)** `client/src/**/*.test.*` | Form validation, submitting values, showing server field errors, client validation rules                                                                                                                                                                                                                                                                                                                   |
| **Browser smoke test** `e2e/smoke.mjs`    | Drives Chrome through 15 workflows: redirect to login, wrong password, duplicate email, sign up, create with validation, edit status, filtering by stat card, search, refresh keeps filters, delete, 404 pages, invalid token logout. It also produced the screenshots below. Run with the app running and freshly seeded: `cd e2e && npm install && npm test` (set `CHROME_PATH` if Chrome is elsewhere). |

GitHub Actions runs lint, both test suites (with a MongoDB service container) and the production build on every push.

### Bugs found and fixed during testing

| Bug                                                                                                                                          | How it was found                                                                    | Fix                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Emails with surrounding spaces (e.g. pasted `" Ada@Example.com "`) were rejected as invalid                                                  | API test for email normalisation failed with 400                                    | Trim and lower-case **before** validating the email format (`z.string().trim().toLowerCase().pipe(z.email())`)                         |
| Leaving _Salary_ empty in the form saved a salary of `0`, and an empty _Applied on_ date failed validation                                   | Reviewing how HTML forms send empty inputs (`""`), then a regression test           | Treat blank strings as "not set" before number/date coercion; blank on update clears the field                                         |
| Searching for text like `(Manual)` or `C++` threw a regex error or matched the wrong records                                                 | Test with regex special characters                                                  | Escape user input before building the case-insensitive `RegExp`                                                                        |
| Interview rate dropped when an interviewed application was later rejected                                                                    | Thinking through the metric's meaning, then a test (applied → interview → rejected) | Compute it from `statusHistory` with a `$facet` aggregation instead of the current status                                              |
| Running `npm test` wiped the development database: `dotenv` loaded `MONGO_URI` from `.env`, so the tests' `dropDatabase()` hit the real data | The seeded demo account disappeared after a test run                                | Tests now only use `MONGO_URI_TEST` (default `jobtrail_test`) and refuse to run against any database whose name doesn't end in `_test` |
| `useAsync` set state synchronously inside an effect (extra render, flagged by oxlint)                                                        | Linter warning                                                                      | Derive `loading` from a request key instead of storing it                                                                              |

## Screenshots

|                                                                                     |                                                                       |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Dashboard with stats, search and filters** ![](docs/screenshots/05-dashboard.png) | **Search results** ![](docs/screenshots/06-search.png)                |
| **Application detail with status history** ![](docs/screenshots/04-detail.png)      | **Add application form** ![](docs/screenshots/03-add-form.png)        |
| **Empty state for a new user** ![](docs/screenshots/02-empty-dashboard.png)         | **Login error from the API** ![](docs/screenshots/01-login-error.png) |

Mobile layout:

<img src="docs/screenshots/07-mobile.png" width="300" alt="Mobile layout" />

<!--
  Demo video: record a 1–2 minute walkthrough (sign up → add → edit status → filter/search → delete)
  and add the link here, e.g. [Watch the demo](https://...).
-->

## AI development experience (Code0)

I used Code0 as a reviewer and second pair of eyes on the finished codebase: to explain the code back to me, review validation logic, check test coverage and suggest performance improvements. I gave it all four tasks in one prompt with the project open, then checked every claim against the source code and the test suite. Treating its output as suggestions to verify, not as facts, turned out to matter: about a quarter of its claims were wrong or out of date.

### Tasks where I used Code0

| # | Task | How Code0 helped | What I verified independently | Outcome |
| --- | --- | --- | --- | --- |
| 1 | **Understand the authentication flow** and look for security weaknesses | Traced the full path correctly: `AuthPage` → `AuthContext` → `api/client.js` → `auth.controller.js` (bcrypt check, `jwt.sign`) → `requireAuth` (`jwt.verify`, user lookup, `req.user`). Flagged the JWT in `localStorage` (XSS exposure), no server-side token revocation on logout, and the need for HTTPS. | Read each file along the path. **Found one wrong claim:** Code0 said `/api/auth/login` and `/register` have no rate limiting, but `server/src/routes/auth.routes.js` applies `authLimiter` (20 requests / 15 min) to both. It also listed the generic "Invalid email or password" message as a weakness, but that is intentional to stop account enumeration (covered by a test in `auth.test.js`). | Confirmed the `localStorage` and revocation points are real trade-offs; both are now listed under [Known limitations](#known-limitations). No code change needed for rate limiting. |
| 2 | **Review the validators**: what happens when a form sends an empty salary or date | Correctly explained that `blankToUndefined` turns `''`/`null` into `undefined` before `z.coerce.number()` / `z.coerce.date()`, so blank form fields are treated as "not set" instead of `0` or an invalid date. Suggested a conditional rule if salary ever becomes required for some statuses. | Checked lines 13–31 of `application.validators.js` and ran the "form-style input" tests in `applications.test.js` (blank → unset, blank on update clears the field, non-numeric → 400). **One outdated claim:** it said the error messages are generic Zod defaults, but the schema already has custom messages ("Salary must be a number", "Applied date must be a valid date"). | Behaviour confirmed correct; no change needed. Kept the conditional-salary idea as a possible future rule. |
| 3 | **Test that one user can't access another user's data** | Wrote a Supertest test in the project's style: Alice creates an application, Bob gets `404` on GET, PATCH and DELETE. It also noticed the existing suite already covers this. | Compared with the existing test `"hides other users' applications behind 404"` (`applications.test.js`, line 230), which checks all three methods **and** that the record still exists afterwards, so it is stricter than Code0's version. Ran `npm test --prefix server`: 29/29 passing. | Didn't add the duplicate test. Confirmed the API returns 404 (not 403) so other users' ids can't be probed. |
| 4 | **Make dashboard search faster** on large data | Explained why the current `$or` of case-insensitive regexes scans every document, and proposed three options: case-insensitive collation index, lower-cased copies of fields with a normal index, or a MongoDB text index, with trade-offs. | Checked the options against how search actually behaves (substring match: "front" finds "Frontend"). **Two suggestions don't keep that behaviour:** a collation index only speeds up exact/equality matches, not a regex `contains`; lower-cased copies with equality also only match whole values. A text index is fast but matches whole words, so "front" would no longer find "Frontend". | Kept the regex for now (it's fast enough for a personal tracker), since the query already filters by an indexed `user` field first. Documented the trade-off in Known limitations: for large data, use Atlas Search with autocomplete/n-gram, or a text index if whole-word search is acceptable. |

### Reflection

- **Where it saved time:** tracing a flow across six files and drafting a test took seconds, and its explanation was a good check of my own understanding of the auth flow.
- **Where it was wrong:** it missed the rate limiter that is already in place, described validation messages that had already been replaced, and suggested two search "optimisations" that would silently change results. All of these were plausible-sounding, so they could only be caught by reading the code and knowing what behaviour the app needs.
- **What I'd do differently:** ask it to cite file and line for every claim, and run the test suite after every suggestion instead of at the end.

## Known limitations

- **Token storage:** the JWT is kept in `localStorage`, which is simple but readable by any script on the page. A production version would use an `httpOnly` cookie with CSRF protection, plus refresh tokens.
- **No server-side logout:** logging out deletes the token in the browser, but the token stays valid until it expires (7 days by default). A token blocklist or short-lived tokens with refresh would fix this.
- **No password reset or email verification.**
- **Search** uses case-insensitive regular expressions, which can't use an index. That is fine for a personal tracker with hundreds of records; a larger dataset would need a MongoDB text index or Atlas Search.
- **Rate limiting** is in-memory, so it resets on restart and isn't shared between multiple server instances.
- **Status history** records changes but they can't be edited or back-dated; seeded demo data starts with only its current status.
- **Salary** is a single yearly number with no currency or range.
- **No deployment** is included; the app runs locally (see above).
- **Browser test** is a scripted smoke test that expects a freshly seeded database, not a full Playwright/Cypress suite.

## License

MIT
