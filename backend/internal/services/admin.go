package services

import (
	"context"
	"math"
	"strings"

	"event-booking/internal/models"

	"gorm.io/gorm"
)

type AdminService interface {
	GetOverview(ctx context.Context) (models.AdminOverview, error)
	ListEvents(ctx context.Context, filter models.AdminEventFilter) ([]models.Event, error)
	ListEventTicketTypes(ctx context.Context, eventID string) ([]models.TicketType, error)
	ListScans(ctx context.Context, filter models.AdminScanFilter) ([]models.TicketScan, error)
}

type adminService struct {
	db                 *gorm.DB
	platformFeePercent float64
}

func NewAdminService(db *gorm.DB, platformFeePercent float64) AdminService {
	if platformFeePercent < 0 {
		platformFeePercent = 0
	}
	return &adminService{db: db, platformFeePercent: platformFeePercent}
}

func (s *adminService) GetOverview(ctx context.Context) (models.AdminOverview, error) {
	var overview models.AdminOverview
	db := s.db.WithContext(ctx)

	if err := db.Model(&models.Organizer{}).Count(&overview.OrganizersCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.User{}).Count(&overview.UsersCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.Event{}).Count(&overview.EventsCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.Event{}).Where("status = ?", models.EventPublished).Count(&overview.PublishedEventsCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.TicketPurchase{}).Count(&overview.PurchasesCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.TicketPurchase{}).Where("status = ?", models.TicketStatusConfirmed).Count(&overview.ConfirmedPurchasesCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.TicketPayment{}).Count(&overview.PaymentsCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.TicketPayment{}).Where("status = ?", models.TicketPaymentPending).Count(&overview.PendingPaymentsCount).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.TicketPayment{}).
		Where("status = ?", models.TicketPaymentVerified).
		Select("COALESCE(SUM(amount), 0)").
		Scan(&overview.VerifiedRevenue).Error; err != nil {
		return overview, err
	}
	if err := db.Model(&models.TicketScan{}).Count(&overview.ScansCount).Error; err != nil {
		return overview, err
	}

	type channelTotals struct {
		Channel models.TicketPurchaseChannel `gorm:"column:channel"`
		Tickets int64                        `gorm:"column:tickets"`
		Revenue float64                      `gorm:"column:revenue"`
	}
	var totals []channelTotals
	if err := db.Model(&models.TicketPurchase{}).
		Where("status != ?", models.TicketStatusCancelled).
		Select("channel, COALESCE(SUM(quantity), 0) AS tickets, COALESCE(SUM(total_amount), 0) AS revenue").
		Group("channel").
		Scan(&totals).Error; err != nil {
		return overview, err
	}

	for _, t := range totals {
		overview.TotalTicketsSold += t.Tickets
		overview.GrossRevenue += t.Revenue
		switch t.Channel {
		case models.TicketPurchaseOnline:
			overview.OnlineTicketsSold += t.Tickets
			overview.OnlineRevenue += t.Revenue
		case models.TicketPurchasePOS:
			overview.POSTicketsSold += t.Tickets
			overview.POSRevenue += t.Revenue
		}
	}

	overview.GrossRevenue = math.Round(overview.GrossRevenue*100) / 100
	overview.OnlineRevenue = math.Round(overview.OnlineRevenue*100) / 100
	overview.POSRevenue = math.Round(overview.POSRevenue*100) / 100
	overview.PlatformFeePercent = s.platformFeePercent
	overview.PlatformFees = math.Round(overview.GrossRevenue*(s.platformFeePercent/100)*100) / 100
	overview.NetRevenue = math.Round((overview.GrossRevenue-overview.PlatformFees)*100) / 100

	return overview, nil
}

func (s *adminService) ListEvents(ctx context.Context, filter models.AdminEventFilter) ([]models.Event, error) {
	query := s.db.WithContext(ctx).Model(&models.Event{})

	if orgID := strings.TrimSpace(filter.OrganizerID); orgID != "" {
		query = query.Where("organizer_id = ?", orgID)
	}
	if status := strings.ToLower(strings.TrimSpace(filter.Status)); status != "" {
		query = query.Where("status = ?", status)
	}
	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + likeEscaper.Replace(search) + "%"
		query = query.Where("(title ILIKE ? OR venue ILIKE ? OR description ILIKE ?)", pattern, pattern, pattern)
	}

	var events []models.Event
	if err := query.Order("created_at DESC").Find(&events).Error; err != nil {
		return nil, err
	}
	if events == nil {
		events = []models.Event{}
	}
	return events, nil
}

func (s *adminService) ListEventTicketTypes(ctx context.Context, eventID string) ([]models.TicketType, error) {
	var ticketTypes []models.TicketType
	if err := s.db.WithContext(ctx).
		Where("event_id = ?", strings.TrimSpace(eventID)).
		Order("created_at DESC").
		Find(&ticketTypes).Error; err != nil {
		return nil, err
	}
	if ticketTypes == nil {
		ticketTypes = []models.TicketType{}
	}
	return ticketTypes, nil
}

func (s *adminService) ListScans(ctx context.Context, filter models.AdminScanFilter) ([]models.TicketScan, error) {
	query := s.db.WithContext(ctx).Model(&models.TicketScan{})

	if status := strings.ToUpper(strings.TrimSpace(filter.Status)); status != "" {
		query = query.Where("status = ?", status)
	}
	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + likeEscaper.Replace(search) + "%"
		query = query.Where("ticket_code ILIKE ?", pattern)
	}

	var scans []models.TicketScan
	if err := query.Order("scanned_at DESC").Limit(200).Find(&scans).Error; err != nil {
		return nil, err
	}
	if scans == nil {
		scans = []models.TicketScan{}
	}
	return scans, nil
}

