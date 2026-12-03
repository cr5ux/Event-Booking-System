# Ticket Sales and Event Booking System Backend

Go/Gin backend using clean architecture conventions.

## Run locally

```bash
cp .env.example .env
go mod tidy
go run ./cmd/server
```

## Run with Docker

```bash
docker compose up --build
```

API health endpoint: `GET http://localhost:8080/health`

RabbitMQ management UI: `http://localhost:15672`
