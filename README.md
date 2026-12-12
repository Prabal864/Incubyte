# Ticketly: Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata.

- **Backend:** Java 21, Spring Boot 3.5, Spring Data JPA, Spring Security (stateless JWT). H2 file database by default, PostgreSQL supported.
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router.

> **Verification status (read this first).**
> The **frontend** was built and verified in the authoring environment: 113 tests pass, `tsc` is clean and the production build succeeds.
> The **Spring Boot backend was written and committed without ever being compiled or run**, because Maven Central was unreachable from that environment. Its tests are written but **have not been executed**. Run `cd backend && mvn verify` before relying on it, and paste the real output into [Test report](#test-report).

## Contents

1. [Features](#features)
2. [Setup](#setup)
3. [API](#api)
4. [Design decisions](#design-decisions)
5. [Test report](#test-report)
6. [Screenshots](#screenshots)
7. [My AI Usage](#my-ai-usage)
8. [Project layout](#project-layout)

## Features

**Users**
- Register and sign in with JWT auth.
- Browse upcoming events.
- Search by name, venue, category, date range and price range.
- Book 1..N tickets. The ticket-count chooser validates input, and the Book button is disabled when an event is sold out or has started.
- "My bookings" page with Cancel. Cancel is offered only while the event has not started and the booking is still confirmed.

**Admins**
- Create, update and delete events.
- Add seats to an event.

**Business rules** (enforced in the backend; the UI mirrors them for usability)
- Event codes are unique.
- Ticket counts are whole numbers, at least 1 and at most the available seats. On any error the seat count is unchanged.
- Past or started events cannot be booked.
- A booking records the user, event, tickets, **unit and total price at booking time**, timestamp and status (`confirmed` or `cancelled`).
- Only the owner can cancel, only before the event starts, and only once. Cancelling returns the seats.

## Setup

Prerequisites: JDK 21, Maven 3.9+, Node 20+ and npm.

### Backend

```bash
cd backend
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='Admin@12345' mvn spring-boot:run
# API on http://localhost:8080, health check at /api/health
```

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `8080` |
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | JDBC settings. Set these for PostgreSQL, e.g. `jdbc:postgresql://localhost:5432/tickets` | file-backed H2 at `./data/event_booking` |
| `JWT_SECRET` | HS256 signing secret, at least 32 bytes. **Set your own outside local dev.** | insecure dev-only value |
| `JWT_EXPIRES_MINUTES` | Token lifetime | `60` |
| `BCRYPT_STRENGTH` | bcrypt cost | `12` |
| `CORS_ORIGINS` | Allowed browser origins | `http://localhost:5173` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | An admin is seeded only if both email and password are set. There is no default password. | not set |

The default database is a real file-backed H2 database, so data survives restarts. It is not in-memory.

### Frontend

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173, proxies /api to http://localhost:8080
```

Optional environment variables: `VITE_PROXY_TARGET` (dev proxy target) and `VITE_API_BASE_URL` (call a deployed API directly).

Other scripts: `npm run build`, `npm run typecheck`, `npm test`, `npm run test:coverage`.

## API

All errors use one envelope: `{"error": {"code": "...", "message": "...", "details": [{"field": "...", "message": "..."}]}}`.

| Method and path | Auth | Description |
|---|---|---|
| `POST /api/auth/register` | none | Create a user and return a token |
| `POST /api/auth/login` | none | Return a token |
| `GET /api/auth/me` | user | Current user |
| `GET /api/events` | user | Upcoming events |
| `GET /api/events/search` | user | Filters: `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` |
| `POST /api/events` | admin | Create an event |
| `PUT /api/events/{id}` | admin | Update an event. Seats cannot be changed here. |
| `DELETE /api/events/{id}` | admin | Delete an event. Returns 409 if it has bookings. |
| `POST /api/events/{id}/add-seats` | admin | Body `{"seats": n}` |
| `POST /api/events/{id}/book` | user | Body `{"tickets": n}` |
| `GET /api/bookings/me` | user | The caller's bookings |
| `POST /api/bookings/{id}/cancel` | owner | Cancel a booking |

Status codes: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict (duplicate code, sold out, insufficient seats, started, already cancelled, event has bookings).

## Design decisions

- **Layered backend.** Controller, service, repository, domain and DTO packages. Controllers only translate HTTP. Rules live in services.
- **Seat integrity without races.** Seats change only through guarded atomic updates: `reserveSeats` runs `UPDATE … WHERE seatsAvailable >= :tickets AND startsAt > :now`. A failed update means no seats were taken, so overselling is impossible regardless of interleaving. Cancellation is a compare-and-set on status (`confirmed` to `cancelled`) followed by a seat increment, so a double cancel cannot return seats twice.
- **Admin edits cannot clobber seats.** `Event` has no seat setter and uses `@DynamicUpdate`.
- **Money** is `BigDecimal` with scale 2. Times are `Instant` (UTC). Request times must carry an offset.
- **Injected `Clock`.** Time-dependent rules are tested deterministically.
- **Security.** Stateless JWT, bcrypt, role always read from the database (never trusted from the token), constant-ish-time login for unknown emails, admin routes enforced in `SecurityConfig`, no default admin password.
- **The API tells the client what is allowed** (`cancellable` on bookings), so the UI does not duplicate the cancellation rule.
- **Schema management** uses `ddl-auto=update` for simplicity. A real deployment should adopt Flyway migrations. This is deliberately deferred.
- **Language choice.** The brief lists Node/TypeScript, Python and Ruby for the backend. Java/Spring Boot was chosen deliberately by the author.

## Test report

### Frontend (executed)

Run from `frontend/` with `npm run test:coverage`:

```
Test Files  14 passed (14)
     Tests  113 passed (113)
Coverage:   statements 93.87%  branches 89.13%  functions 89.10%  lines 96.67%
```

`npx tsc --noEmit -p .` reports no errors, and `npm run build` succeeds.

Covered: formatting, bookability, validation, API client and endpoints, auth context, event card, booking dialog, sign-in, registration, events page (search, reset, booking flow), My Bookings (cancel flow) and admin page (create, edit, delete, add seats), plus routing and guards.

### Backend (NOT executed)

Integration tests live in `backend/src/test/java/com/eventbooking` and use MockMvc against a real H2 database: auth, events CRUD and authorization, search, booking and cancellation rules, and a concurrency test (12 threads competing for 5 seats).

They have **not been run**. To run them and generate the JaCoCo report:

```bash
cd backend && mvn verify      # report: backend/target/site/jacoco/index.html
```

Paste the actual results here once run:

```
(pending: results from `mvn verify`)
```

Known risks in the unexecuted backend: the concurrency test depends on H2's row-locking behaviour and may need its timeouts tuned. Some Jackson record-binding and error-message assertions were reasoned about rather than observed.

## Screenshots

These screenshots show the real frontend running in headless Chromium. **The API responses were mocked** (the backend could not be run), so they show UI states, not an end-to-end session. Replace them with screenshots from a full-stack run if desired.

| | |
|---|---|
| ![Events (desktop)](docs/screenshots/desktop-events.png) | ![Events (mobile)](docs/screenshots/mobile-events.png) |
| ![Booking dialog](docs/screenshots/desktop-book-dialog.png) | ![My bookings](docs/screenshots/desktop-bookings.png) |
| ![Admin](docs/screenshots/desktop-admin.png) | ![Sign in](docs/screenshots/desktop-login.png) |

## My AI Usage

**Tools.** Claude (Anthropic), used through a coding-agent session, for the whole build.

**What AI did.**
- Scaffolded both projects.
- Wrote the failing tests first for each slice (auth, events, bookings, frontend helpers, API client, components and pages), then the implementation that made them pass.
- Wrote the README draft.
- Generated the screenshots with a Playwright script against a mocked API.

**How it was used.** Work followed red, green, refactor. Each RED commit contains only tests, and I confirmed they failed before writing code. Each GREEN commit adds the minimum implementation. Every AI-assisted commit carries a `Co-authored-by:` trailer.

**What I decided or changed.**
- Chose Spring Boot for the backend. The agent had first built a Python/FastAPI version, which was discarded, so it remains in early git history.
- Chose the business-rule edge cases and UI wording.
- Reviewed the generated code and diffs.

**Where AI got things wrong, and what was done.**
- An early RED commit accidentally included scaffolding. It was split into separate commits.
- Some early Python tests passed for the wrong reason (a 404), so the assertions were tightened.
- `tsc` caught a type bug in the `Bookability` union and a missing Node type. Both were fixed.
- A test helper typed empty strings, which `user-event` rejects. The test helper was fixed, not the implementation.
- The backend could not be compiled in the authoring environment. That limitation is stated plainly above instead of being papered over.

**Reflection.** AI sped up scaffolding and test writing considerably. The value of TDD was highest on the seat-integrity and cancellation rules. The main risk is confident-looking code that has never run, which is why the unverified backend is flagged rather than described as working.

The unedited AI chat exports belong in [`prompts/`](prompts/). Add them before submitting. They are not included automatically.

## Project layout

```
backend/     Spring Boot API (src/main, src/test, pom.xml)
frontend/    React + TypeScript SPA (src, vite.config.ts)
docs/        screenshots
prompts/     unedited AI chat exports (add before submitting)
```
