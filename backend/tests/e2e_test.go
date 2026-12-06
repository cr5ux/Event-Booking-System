package tests

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path"
	"strings"
	"sync"
	"testing"
	"time"

	"event-booking/internal/config"
	"event-booking/internal/database"
	"event-booking/internal/handlers"
	"event-booking/internal/models"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

type apiEnvelope struct {
	Success bool            `json:"success"`
	Data    json.RawMessage `json:"data"`
	Error   struct {
		Message string `json:"message"`
		Code    string `json:"code"`
	} `json:"error"`
}

func TestAPIE2E_RoleAuthorizationAndConcurrentInventory(t *testing.T) {
	dsn := strings.TrimSpace(os.Getenv("E2E_DATABASE_URL"))
	if dsn == "" {
		t.Skip("set E2E_DATABASE_URL to a disposable PostgreSQL database ending in _test")
	}
	parsed, err := url.Parse(dsn)
	if err != nil {
		t.Fatalf("parse E2E_DATABASE_URL: %v", err)
	}
	if !strings.HasSuffix(path.Base(parsed.Path), "_test") {
		t.Fatalf("refusing to run against database %q: its name must end in _test", path.Base(parsed.Path))
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		t.Fatalf("connect to E2E PostgreSQL: %v", err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("get E2E SQL database: %v", err)
	}
	sqlDB.SetMaxOpenConns(20)
	t.Cleanup(func() { _ = sqlDB.Close() })

	if err := database.AutoMigrate(db); err != nil {
		t.Fatalf("migrate E2E database: %v", err)
	}
	truncateE2EData(t, db)
	t.Cleanup(func() { truncateE2EData(t, db) })

	cfg := &config.Config{
		AccessTokenSecret:              "e2e-access-secret-change-me-32-bytes",
		RefreshTokenSecret:             "e2e-refresh-secret-change-me-32-bytes",
		FrontendURL:                    "http://localhost:3000",
		PlatformFeePercent:             5,
		PasswordMinLength:              12,
		BootstrapPlatformAdminEmail:    "admin@example.test",
		BootstrapPlatformAdminUsername: "e2e-admin",
		BootstrapPlatformAdminName:     "E2E Admin",
		BootstrapPlatformAdminPassword: "E2EAdminPassword123!",
	}
	if err := database.BootstrapPlatformAdmin(db, cfg); err != nil {
		t.Fatalf("bootstrap E2E admin: %v", err)
	}

	gin.SetMode(gin.TestMode)
	router := gin.New()
	handlers.SetupRoutes(router, db, cfg)

	adminCookie := login(t, router, "admin@example.test", cfg.BootstrapPlatformAdminPassword)
	adminOverview := performJSON(router, http.MethodGet, "/api/admin/overview", nil, adminCookie)
	if adminOverview.Code != http.StatusOK {
		t.Fatalf("admin overview: got %d, want 200; body=%s", adminOverview.Code, adminOverview.Body.String())
	}

	attendeePassword := "E2EAttendeePassword123!"
	attendeeSignup := performJSON(router, http.MethodPost, "/api/auth/register", map[string]any{
		"name": "E2E Attendee", "username": "e2e-attendee", "email": "attendee@example.test",
		"password": attendeePassword, "role": "attendee",
	}, nil)
	requireStatus(t, attendeeSignup, http.StatusCreated)
	attendeeCookie := login(t, router, "attendee@example.test", attendeePassword)

	organizerPassword := "E2EOrganizerPassword123!"
	organizerSignup := performJSON(router, http.MethodPost, "/api/auth/organizer/register", map[string]any{
		"company_name": "E2E Events", "description": "E2E test organizer",
		"name": "E2E Organizer", "username": "e2e-organizer", "email": "organizer@example.test",
		"password": organizerPassword,
	}, nil)
	requireStatus(t, organizerSignup, http.StatusCreated)
	organizer := decodeData[models.Organizer](t, organizerSignup)
	organizerCookie := login(t, router, "organizer@example.test", organizerPassword)

	// An attendee is authenticated but may not create events or use admin routes.
	for _, route := range []string{"/api/admin/overview", "/api/events"} {
		response := performJSON(router, http.MethodGet, route, nil, attendeeCookie)
		requireStatus(t, response, http.StatusUnauthorized)
	}
	unauthenticated := performJSON(router, http.MethodGet, "/api/events", nil, nil)
	requireStatus(t, unauthenticated, http.StatusUnauthorized)

	start := time.Now().UTC().Add(2 * time.Hour).Truncate(time.Second)
	end := start.Add(time.Hour)
	eventResponse := performJSON(router, http.MethodPost, "/api/events", map[string]any{
		"title": "E2E Inventory Event", "description": "Event created by API E2E test",
		"venue": "Test Venue", "start_time": start.Format(time.RFC3339),
		"end_time": end.Format(time.RFC3339), "staff": []string{},
	}, organizerCookie)
	requireStatus(t, eventResponse, http.StatusCreated)
	event := decodeData[models.Event](t, eventResponse)
	if event.OrganizerID != organizer.ID || event.Status != models.EventDraft {
		t.Fatalf("created event ownership/status: got organizer=%s status=%s", event.OrganizerID, event.Status)
	}

	publishResponse := performJSON(router, http.MethodPut, "/api/events/"+event.ID+"/publish", nil, organizerCookie)
	requireStatus(t, publishResponse, http.StatusOK)

	ticketTypeResponse := performJSON(router, http.MethodPost, "/api/ticket-types", map[string]any{
		"event_id": event.ID, "name": "Last Seat", "price": 1000, "quantity": 1,
		"description": "One ticket for the concurrency check", "active": true,
	}, organizerCookie)
	requireStatus(t, ticketTypeResponse, http.StatusCreated)
	ticketType := decodeData[models.TicketType](t, ticketTypeResponse)

	// The two requests race for one available ticket. Exactly one may commit.
	purchaseBody := map[string]any{
		"event_id": event.ID, "ticket_type_id": ticketType.ID,
		"quantity": 1, "payment_type": "Cash",
	}
	startRace := make(chan struct{})
	results := make(chan int, 2)
	var wg sync.WaitGroup
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-startRace
			results <- performJSON(router, http.MethodPost, "/api/ticket-purchases/events", purchaseBody, attendeeCookie).Code
		}()
	}
	close(startRace)
	wg.Wait()
	close(results)
	created, conflict := 0, 0
	for status := range results {
		switch status {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
			conflict++
		default:
			t.Errorf("concurrent purchase returned unexpected status %d; want 201 or 409", status)
		}
	}
	if created != 1 || conflict != 1 {
		t.Fatalf("one-ticket inventory race: got %d created and %d conflicts; want one of each", created, conflict)
	}

	var persistedType models.TicketType
	if err := db.First(&persistedType, "id = ?", ticketType.ID).Error; err != nil {
		t.Fatalf("reload ticket type: %v", err)
	}
	if persistedType.SoldQuantity != 1 || persistedType.SoldQuantity > persistedType.Quantity {
		t.Fatalf("inventory invariant failed: sold=%d capacity=%d", persistedType.SoldQuantity, persistedType.Quantity)
	}

	// The attendee cannot access organizer reporting; its owner can.
	attendeeReport := performJSON(router, http.MethodGet, "/api/organizer/financial-report", nil, attendeeCookie)
	requireStatus(t, attendeeReport, http.StatusUnauthorized)
	financialResponse := performJSON(router, http.MethodGet, "/api/organizer/financial-report", nil, organizerCookie)
	requireStatus(t, financialResponse, http.StatusOK)
	var report struct {
		GrossRevenue    float64 `json:"gross_revenue"`
		VerifiedRevenue float64 `json:"verified_revenue"`
		PlatformFees    float64 `json:"platform_fees"`
		NetIncome       float64 `json:"net_income"`
	}
	decodeEnvelope(t, financialResponse, &report)
	if report.GrossRevenue != 1000 || report.VerifiedRevenue != 0 || report.PlatformFees != 50 || report.NetIncome != 950 {
		t.Fatalf("unexpected report: gross=%.2f verified=%.2f fees=%.2f net=%.2f", report.GrossRevenue, report.VerifiedRevenue, report.PlatformFees, report.NetIncome)
	}

	// Create real POS and scanner accounts; each role gets its own route family.
	posCookie := registerStaffAndLogin(t, router, organizerCookie, organizer.ID, "pos", "e2e-pos", "pos@example.test")
	scannerCookie := registerStaffAndLogin(t, router, organizerCookie, organizer.ID, "scanner", "e2e-scanner", "scanner@example.test")
	requireStatus(t, performJSON(router, http.MethodGet, "/api/ticket-purchases", nil, posCookie), http.StatusOK)
	requireStatus(t, performJSON(router, http.MethodGet, "/api/ticket-scans", nil, scannerCookie), http.StatusOK)
	requireStatus(t, performJSON(router, http.MethodPost, "/api/ticket-scans", map[string]any{"ticket_code": "UNKNOWN-CODE"}, posCookie), http.StatusUnauthorized)
}

func registerStaffAndLogin(t *testing.T, router http.Handler, organizerCookie *http.Cookie, organizerID, role, username, email string) *http.Cookie {
	t.Helper()
	password := "E2EStaffPassword123!"
	response := performJSON(router, http.MethodPost, "/api/users/staff", map[string]any{
		"name": "E2E " + strings.ToUpper(role), "username": username, "email": email,
		"password": password, "role": role, "organizer_id": organizerID,
	}, organizerCookie)
	requireStatus(t, response, http.StatusCreated)
	return login(t, router, email, password)
}

func login(t *testing.T, router http.Handler, identifier, password string) *http.Cookie {
	t.Helper()
	response := performJSON(router, http.MethodPost, "/api/auth/login/"+url.PathEscape(identifier)+"?password="+url.QueryEscape(password), nil, nil)
	requireStatus(t, response, http.StatusOK)
	for _, cookie := range response.Result().Cookies() {
		if cookie.Name == "accessToken" {
			return cookie
		}
	}
	t.Fatal("login response did not set accessToken cookie")
	return nil
}

func performJSON(router http.Handler, method, target string, body any, cookie *http.Cookie) *httptest.ResponseRecorder {
	var payload []byte
	if body != nil {
		payload, _ = json.Marshal(body)
	}
	request := httptest.NewRequest(method, target, bytes.NewReader(payload))
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		request.AddCookie(cookie)
	}
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func decodeData[T any](t *testing.T, response *httptest.ResponseRecorder) T {
	t.Helper()
	var value T
	decodeEnvelope(t, response, &value)
	return value
}

func decodeEnvelope(t *testing.T, response *httptest.ResponseRecorder, dst any) {
	t.Helper()
	var envelope apiEnvelope
	if err := json.Unmarshal(response.Body.Bytes(), &envelope); err != nil {
		t.Fatalf("decode response: %v; body=%s", err, response.Body.String())
	}
	if !envelope.Success {
		t.Fatalf("response was not successful: %s", response.Body.String())
	}
	if err := json.Unmarshal(envelope.Data, dst); err != nil {
		t.Fatalf("decode response data: %v; body=%s", err, response.Body.String())
	}
}

func requireStatus(t *testing.T, response *httptest.ResponseRecorder, want int) {
	t.Helper()
	if response.Code != want {
		t.Fatalf("got HTTP %d, want %d; body=%s", response.Code, want, response.Body.String())
	}
}

func truncateE2EData(t *testing.T, db *gorm.DB) {
	t.Helper()
	if err := db.Exec("TRUNCATE TABLE ticket_scans, ticket_payments, ticket_purchases, ticket_types, events, credentials, users, organizers RESTART IDENTITY CASCADE").Error; err != nil {
		t.Fatalf("clear E2E test data: %v", err)
	}
}
