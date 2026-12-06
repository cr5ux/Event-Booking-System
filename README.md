# Event Booking System

A full-stack event and ticket management system for organizers, attendees, box-office staff, door scanners, and platform administrators. Organizers publish events and ticket types; attendees and POS staff create ticket purchases; permitted staff verify payments; scanners validate entry and prevent reuse of a ticket code.

The repository contains a React/TypeScript web client and a Go/Gin API backed by PostgreSQL. Database schema migration runs on API startup. The application does not seed sample events, attendees, or tickets. An administrator can be bootstrapped through environment variables.

## Application architecture

```mermaid
flowchart LR
  Browser[React + TypeScript / Vite :3000] -->|/api proxy, HTTP-only cookies| API[Go + Gin API :8080]
  API --> Auth[Middleware: JWT + role checks]
  Auth --> Handlers[HTTP handlers]
  Handlers --> Services[Domain services]
  Services --> DB[(PostgreSQL)]
  API -->|GORM AutoMigrate on startup| DB
```

- **Frontend (`frontend/src`)**: Vite serves the React app on port 3000. Pages are grouped by role and use a shared API client. Vite proxies `/api` to `http://localhost:8080` in development. The browser sends session cookies with API requests.
- **API entry point (`backend/cmd/server`)**: loads environment configuration, connects to PostgreSQL, applies GORM migrations, optionally bootstraps the first platform admin, configures CORS, then mounts API routes and Swagger.
- **HTTP layer (`backend/internal/handlers`)**: binds and validates request payloads, obtains the authenticated identity from middleware, calls domain services, and returns standard JSON responses.
- **Authorization (`backend/internal/middleware`)**: `RequireAuth` validates the signed access-token cookie and adds user ID, role, and organizer ID to the request context. `RequireRole` gates route groups by role.
- **Domain layer (`backend/internal/services`)**: implements registration, event lifecycle, ticket inventory, payment verification, scanning, and organizer reporting rules.
- **Persistence (`backend/internal/models`, `backend/internal/database`)**: GORM models map to PostgreSQL tables. `SafeMigrate` applies startup migrations for users, credentials, organizers, events, ticket types, purchases, payments, and scans.

The API uses access and refresh token signing secrets. The existing `backend/.env.example` does not yet include the current required `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` values; add them to `backend/.env` as shown below.

## Run and demonstrate with Docker Compose

### Requirements

- Docker Desktop with Docker Compose
- Node.js and npm for the browser client
- Go 1.25 or later only if running the API directly on the host

### Start PostgreSQL and the API

From the repository root, copy the backend example configuration:

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` and add two distinct, long random secrets:

```dotenv
ACCESS_TOKEN_SECRET=replace-with-a-long-random-access-secret
REFRESH_TOKEN_SECRET=replace-with-a-different-long-random-refresh-secret
```

For a local demo, enable the bootstrap admin and set its initial credentials:

```dotenv
BOOTSTRAP_ADMIN_ENABLED=true
BOOTSTRAP_ADMIN_EMAIL=admin@example.com
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_DISPLAY_NAME=Platform Admin
BOOTSTRAP_ADMIN_PASSWORD=DemoAdmin123!
```

The sample password is at least 12 characters and uses uppercase, lowercase, digits, and a symbol. Replace it and both secrets before using the app anywhere beyond a local demo. Bootstrap only creates an admin if none exists; it does not reset an existing admin's password.

Start the API and PostgreSQL. These commands run from `backend`:

```powershell
Set-Location backend
docker compose up --build -d
docker compose ps
docker compose logs backend
```

Expected result: the `postgres` and `backend` services reach `Up`/`running`; the backend log reports successful database migrations and that it is listening on port 8080. Verify the API and database health:

```powershell
Invoke-RestMethod http://localhost:8080/health
```

Expected response:

```json
{"database":"connected","status":"ok"}
```

The same API health route is also available at `http://localhost:8080/api/health`. Compose exposes PostgreSQL on port 5432 by default and stores data in the `postgres_data` volume. If startup happens before PostgreSQL is ready, Compose's restart policy retries the API container; check `docker compose logs backend` if it remains unhealthy.

### Start the browser client

In a second terminal, from the repository root:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. The browser client uses the Vite proxy for API calls, so the backend must be reachable at port 8080. To stop the backend stack, run `docker compose down` from `backend`. To also delete the saved demo database, run `docker compose down -v` there; this removes all records in the Compose volume.

### Optional: run the API directly on the host

Run PostgreSQL with Docker Compose or install it locally. For a host-run Go API, set `DB_HOST=localhost`, set `DB_PORT` to the mapped PostgreSQL port (normally `5432`), add the two token secrets, and set the database credentials in `backend/.env`. Then:

```powershell
Set-Location backend
go run ./cmd/server
```

The configured database user must be able to connect to the `postgres` database and create the application database if it does not already exist. The API migrates its tables on startup.

## First-run sample data and workflow

These are manual sample values to enter in the UI. They are examples, not automatically seeded database records. Use a password with at least 12 characters and at least three of uppercase letters, lowercase letters, digits, and symbols.

1. **Platform admin:** go to `/login` and sign in using the bootstrap email and password from `backend/.env`. The admin area provides platform overview, event, scan, and user views.
2. **Organizer:** sign out, open `/organizer/register`, and enter:
   - Organization: `Nairobi Live Events`
   - Organizer name: `Amina Otieno`
   - Username: `amina.events`
   - Email: `amina@example.com`
   - Description: `Local concerts, talks, and community events.`
   - Password: choose a compliant demo password.
3. **Event:** sign in as the organizer, open **Events**, and create a future-dated event:
   - Title: `Nairobi Community Music Night`
   - Description: `An evening of live local music. Doors open 30 minutes before the event.`
   - Venue: `The Nairobi Arboretum`
   - Start and end: choose future dates in your local time; the end must be after the start.
   - Save as draft. Add ticket types, then publish it. Attendees see published events only.
4. **Ticket types:** add `Early Bird` at `1000` with quantity `50`, and `VIP` at `2500` with quantity `10`. Prices are numeric amounts; the app does not force a currency. Both ticket types can have an optional sale window.
5. **Attendee:** sign out, open `/signup`, and register `Brian Kamau` with username `brian.kamau`, email `brian@example.com`, and a compliant password.
6. **Purchase:** sign in as the attendee, choose the published event and a ticket type, then submit payment details. `Cash` does not require a transaction reference; other payment methods require one. The purchase gets a generated ticket code and a pending payment record.
7. **Verify payment and check in:** sign in as the organizer and verify the pending payment. A scanner-role account can then use **Scanner** to enter the ticket code. A successful check-in requires verified payment, a published event, and a scan during the event's start/end window. Reusing a valid ticket code is recorded as already used.

Organizers create POS and scanner staff accounts from the **Users** area. POS staff record in-person sales; scanner staff handle entry validation.

## Database relationships

The tables are connected by IDs and application-level ownership rules. Some associations, such as event staff, are stored as JSON rather than normalized join rows.

| Parent / owner | Relationship | Child / dependent | Meaning |
| --- | --- | --- | --- |
| `organizers.id` | one-to-many via `users.organizer_id` | `users` | An organizer has an owner and may have POS/scanner staff. Attendees and platform admins have no organizer ID. |
| `organizers.id` | one-to-many via `events.organizer_id` | `events` | Each event belongs to one organizer. The organizer ID in the signed token scopes organizer actions and reports. |
| `events.id` | one-to-many via `ticket_types.event_id` | `ticket_types` | Each ticket type is attached to one event and holds price, capacity, sold count, active state, and optional sale dates. |
| `events.id` | one-to-many via `ticket_purchases.event_id` | `ticket_purchases` | Each purchase is for one event. |
| `ticket_types.id` | one-to-many via `ticket_purchases.ticket_type_id` | `ticket_purchases` | Each purchase refers to one ticket type and snapshots quantity, unit price, total, channel, and status. |
| `users.id` | one-to-many via `ticket_purchases.buyer_id` | `ticket_purchases` | Identifies who owns the purchase. `sold_by_id` optionally identifies the POS seller. |
| `ticket_purchases.id` | one-to-one via unique `ticket_payments.purchase_id` | `ticket_payments` | A purchase has at most one payment record, with method, reference, amount, verification status, and verifier. |
| `ticket_purchases.id` | one-to-many via `ticket_scans.purchase_id` | `ticket_scans` | Scan attempts retain their result, scanner, and timestamp; invalid attempts can lack a matching purchase. |
| `events.staff` | JSON array of user IDs | `users.id` | Event assignment list. Services validate that assigned staff belong to that event's organizer. |
| `users.id` | one-to-one via `credentials.user_id` | `credentials` | Password hash, session refresh-token hash, lockout counters, and reset-token state are held separately from profile data. |

The model fields and migration registration are in `backend/internal/models` and `backend/internal/database/migration.go`. Treat the listed ID associations as the logical data model; the services also enforce ownership and access checks when querying related records.

## Role-based authorization

Authentication is required for application data routes except registration, login, password reset, and the health endpoint. Login sets HTTP-only `accessToken` and `refreshToken` cookies. The API reads the access cookie, validates its signature/expiry, and uses role and organizer claims for subsequent route and ownership checks.

| Role | Representative allowed operations | Representative denied operations |
| --- | --- | --- |
| Attendee | List published events and ticket types; purchase tickets; view own purchases/tickets | Create or edit events; access admin routes; buy for another user (buyer ID is set from the authenticated user) |
| Organizer | Manage own organization, events, ticket types, and staff; view sales and financial report; verify payments | Manage another organizer's event or organization data |
| POS staff | List relevant events/ticket types; create POS purchases; view purchases they sold; verify permitted payments | Create/publish events or access platform admin endpoints |
| Scanner staff | Scan ticket codes; see own scans; verify permitted payments | Create purchases or manage events |
| Platform admin | Platform overview, event/user directories, event ticket types, and scan reports | Attendee-only purchase creation is not available to admin |

The role check is attached per route group in `backend/internal/handlers/handlers.go`; domain services also check role and organizer ownership for sensitive actions. In the current middleware, a role mismatch is returned as HTTP `401` with `Forbidden Role`; missing or invalid authentication is also `401`. Ownership/domain permission failures can return `403`. The end-to-end tests below demonstrate public access, role rejection, organizer-scoped behavior, POS/scanner access, and admin access against the real routes.

## Ticket inventory and concurrent sales

A ticket type stores `quantity` (capacity) and `sold_quantity` (allocated quantity). `CreatePurchase` in `backend/internal/services/ticket_purchase.go` runs inside a PostgreSQL transaction and selects the ticket-type row with `FOR UPDATE` (`SELECT ... FOR UPDATE` through GORM). PostgreSQL serializes competing purchases for that row: the next transaction waits, then reads the latest sold count. Inside the same transaction the service checks that:

1. The ticket type belongs to the requested event, is active, and its optional sale window is open.
2. The event is published.
3. The buyer stays within the per-ticket-type purchase limit of five.
4. `sold_quantity + requested_quantity <= quantity`.

On success, it inserts the purchase and pending payment, then increments `sold_quantity` before committing. These writes roll back together if a later operation fails. A competing purchase that exceeds the remaining inventory gets a conflict response, so two buyers cannot both allocate the final ticket using this code path. Cancelling a purchase also locks the purchase and ticket-type rows and returns its quantity to inventory within a transaction.

## Organizer balance and financial report

The organizer report is calculated by `GetFinancialReport` in `backend/internal/services/organizer.go`. It is an event-sales summary, not a payout ledger or bank balance:

- **Gross revenue:** sum of `ticket_purchases.total_amount` for the organizer's events, excluding purchases with `cancelled` status. This includes both online and POS channels, regardless of whether their payment has been verified.
- **Online/POS revenue and ticket counts:** the same non-cancelled purchases split by `channel` (`online` or `pos`).
- **Verified revenue:** separately sums payment amounts whose `ticket_payments.status` is `verified`. It is a collection-status metric; it does not currently reduce gross revenue or determine net income.
- **Platform fees:** `round(gross_revenue × platform_fee_percent / 100, 2)`. The configured percentage defaults to 5% (`PLATFORM_FEE_PERCENT`).
- **Net income:** `round(gross_revenue − platform_fees, 2)`.

Example at a 5% fee: one non-cancelled ticket purchase for 1,000 gives gross revenue 1,000, platform fees 50, and net income 950. If its payment is still pending, verified revenue is 0 while the gross/net values above remain unchanged. Reports use the numeric price values supplied at ticket creation; there is no currency conversion or payout settlement in this calculation.

## Backend end-to-end tests

The API E2E test boots the actual Gin router and handlers in-process and connects to a separate PostgreSQL test database. It exercises registration and cookie login, role-restricted routes, organizer event and ticket setup, parallel purchases against a one-ticket inventory, and organizer financial-report values. It refuses to run against database names that do not end in `_test` and truncates the dedicated test tables before and after the case.

From `backend`:

```powershell
docker compose -f tests/docker-compose.yml up -d --wait
$env:E2E_DATABASE_URL = 'postgres://event_booking_test:event_booking_test@localhost:5433/event_booking_test?sslmode=disable'
go test ./tests -v
Remove-Item Env:E2E_DATABASE_URL
docker compose -f tests/docker-compose.yml down -v
```

`go test ./...` compiles and runs any package-level tests; the E2E test is skipped unless `E2E_DATABASE_URL` is set. The dedicated test Compose file maps its disposable database to host port 5433, separate from the app's default 5432 port. Do not point this variable at a development or production database.

## Useful URLs and API reference

| Item | Address |
| --- | --- |
| Frontend | <http://localhost:3000> |
| API health | <http://localhost:8080/health> |
| API health under route group | <http://localhost:8080/api/health> |
| Swagger UI | <http://localhost:8080/swagger/index.html> |
| API prefix | `/api` |

Core route groups are `/api/auth`, `/api/organizer`, `/api/events`, `/api/ticket-types`, `/api/ticket-purchases`, `/api/ticket-payments`, `/api/ticket-scans`, and `/api/admin`. Swagger is served by the backend; route definitions and authorization are registered in `backend/internal/handlers/handlers.go`.

## Configuration and current limitations

- `backend/.env.example` includes legacy `JWT_SECRET` and `JWT_EXPIRATION_HOURS` names. The current code requires `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET`; runtime defaults are in `backend/internal/config/config.go`.
- SMTP environment settings exist, but the current forgot-password service does not call the email sender, so password-reset emails are not delivered in this version.
- Redis and RabbitMQ are not services in the supplied Compose file and are not required by the current startup path.
- `backend/go.mod` declares Go 1.25 and the Dockerfile uses a Go 1.25 builder image to match it.
- Before deployment, replace the demo credentials and secrets, use HTTPS, configure the frontend origin and secure cookies, and plan database backups.

## Project layout

```text
backend/
  cmd/server/          API entry point
  internal/            handlers, services, models, config, database, middleware
  tests/               PostgreSQL-backed HTTP end-to-end test and test database Compose file
  docs/                API and architecture documentation placeholder
  docker-compose.yml   PostgreSQL and API services
frontend/
  src/pages/           attendee, organizer, staff, admin, and auth screens
  src/services/        browser API client and domain services
```
