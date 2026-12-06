# Backend end-to-end test

`e2e_test.go` starts the production Gin router with a PostgreSQL-backed test database. It covers admin, organizer, attendee, POS, and scanner authorization; registration and cookie login; event/ticket setup; two simultaneous purchases competing for one ticket; inventory integrity; and organizer financial-report values.

Run only against the disposable database defined in `docker-compose.yml`. From the `backend` directory:

```powershell
docker compose -f tests/docker-compose.yml up -d --wait
$env:E2E_DATABASE_URL = 'postgres://event_booking_test:event_booking_test@localhost:5433/event_booking_test?sslmode=disable'
go test ./tests -v
Remove-Item Env:E2E_DATABASE_URL
docker compose -f tests/docker-compose.yml down -v
```

The test refuses database names that do not end in `_test`. It migrates and truncates the test database tables before the case, then clears them afterward. The Compose service uses port 5433 so it can run alongside the app database on port 5432. Do not point `E2E_DATABASE_URL` at a development or production database.

To compile all backend packages without running the database-backed case:

```powershell
go test ./...
```

The E2E test is skipped when `E2E_DATABASE_URL` is unset.