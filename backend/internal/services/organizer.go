package services

import (
	"context"
	"math"
	"strings"
	"time"

	"event-booking/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type OrganizerService interface {
	CreateOrganizer(
		ctx context.Context,
		input models.CreateOrganizerInput,
	) (models.Organizer, error)

	UpdateOrganizer(
		ctx context.Context,
		organizerID string,
		input models.UpdateOrganizerInput,
		actorID string,
	) error

	ListOrganizers(
		ctx context.Context,
	) ([]models.Organizer, error)

	GetOrganizer(
		ctx context.Context,
		organizerID string,
	) (models.Organizer, error)

	GetFinancialReport(
		ctx context.Context,
		organizerID string,
	) (models.OrganizerFinancialReport, error)
}

type organizerService struct {
	db                 *gorm.DB
	userService        UserService
	platformFeePercent float64
}

func NewOrganizerService(db *gorm.DB, userService UserService, platformFeePercent float64) OrganizerService {
	if platformFeePercent < 0 {
		platformFeePercent = 0
	}
	return &organizerService{
		db:                 db,
		userService:        userService,
		platformFeePercent: platformFeePercent,
	}
}

// Create Organizer and register its owner.
func (s *organizerService) CreateOrganizer(ctx context.Context, input models.CreateOrganizerInput) (models.Organizer, error) {

	now := time.Now()
	organizer := models.Organizer{
		ID:          uuid.NewString(),
		Name:        strings.TrimSpace(input.CompanyName),
		Description: strings.TrimSpace(input.Description),
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	userInput := models.CreateUserInput{
		Name:        input.Name,
		UserName:    input.UserName,
		Email:       input.Email,
		Password:    input.Password,
		Role:        models.RoleOrganizer,
		OrganizerID: organizer.ID,
	}

	if err := s.db.WithContext(ctx).Create(&organizer).Error; err != nil {
		return models.Organizer{}, err
	}
	_, err := s.userService.RegisterUser(ctx, &userInput)
	if err != nil {
		return models.Organizer{}, err
	}

	return organizer, nil
}

// Update Organizer.
func (s *organizerService) UpdateOrganizer(ctx context.Context, organizerID string, input models.UpdateOrganizerInput, actorID string) error {

	organizer, err := s.GetOrganizer(ctx, organizerID)
	if err != nil {
		return err
	}

	users, err := s.userService.ListUsers(ctx, &models.UserFilter{Role: string(models.RoleOrganizer), OrganizerID: &organizerID})
	if err != nil {
		return err
	}

	if len(users) == 0 {
		return models.ErrForbidden
	}

	if len(users) != 0 && users[0].ID != actorID {
		return models.ErrForbidden
	}

	now := time.Now()
	organizer.Name = input.Name
	organizer.Description = input.Description
	organizer.UpdatedAt = now

	err = s.db.WithContext(ctx).Save(&organizer).Error
	if err != nil {
		return err
	}

	return nil
}

// List Organizers.
func (s *organizerService) ListOrganizers(ctx context.Context) ([]models.Organizer, error) {

	var organizers []models.Organizer

	err := s.db.WithContext(ctx).Order("created_at DESC").Find(&organizers).Error

	if err != nil {
		return nil, err
	}

	return organizers, nil
}

// Get Organizer by ID.
func (s *organizerService) GetOrganizer(ctx context.Context, organizerID string) (models.Organizer, error) {

	var organizer models.Organizer

	err := s.db.WithContext(ctx).Where("id = ?", organizerID).First(&organizer).Error

	if err != nil {
		return models.Organizer{}, err
	}

	return organizer, nil
}

// GetFinancialReport computes ticket sales, revenue, platform fees, and net income for an organizer.
func (s *organizerService) GetFinancialReport(ctx context.Context, organizerID string) (models.OrganizerFinancialReport, error) {
	var report models.OrganizerFinancialReport
	db := s.db.WithContext(ctx)

	if err := db.Model(&models.Event{}).
		Where("organizer_id = ?", organizerID).
		Count(&report.TotalEvents).Error; err != nil {
		return report, err
	}

	if err := db.Model(&models.Event{}).
		Where("organizer_id = ? AND status = ?", organizerID, models.EventPublished).
		Count(&report.PublishedEvents).Error; err != nil {
		return report, err
	}

	type channelTotals struct {
		Channel models.TicketPurchaseChannel `gorm:"column:channel"`
		Tickets int64                        `gorm:"column:tickets"`
		Revenue float64                      `gorm:"column:revenue"`
	}
	var totals []channelTotals
	if err := db.Table("ticket_purchases").
		Joins("INNER JOIN events ON events.id = ticket_purchases.event_id").
		Where("events.organizer_id = ? AND ticket_purchases.status != ?", organizerID, models.TicketStatusCancelled).
		Select("ticket_purchases.channel AS channel, COALESCE(SUM(ticket_purchases.quantity), 0) AS tickets, COALESCE(SUM(ticket_purchases.total_amount), 0) AS revenue").
		Group("ticket_purchases.channel").
		Scan(&totals).Error; err != nil {
		return report, err
	}

	for _, t := range totals {
		report.TotalTicketsSold += t.Tickets
		report.GrossRevenue += t.Revenue
		switch t.Channel {
		case models.TicketPurchaseOnline:
			report.OnlineTicketsSold += t.Tickets
			report.OnlineRevenue += t.Revenue
		case models.TicketPurchasePOS:
			report.POSTicketsSold += t.Tickets
			report.POSRevenue += t.Revenue
		}
	}

	if err := db.Table("ticket_payments").
		Joins("INNER JOIN ticket_purchases ON ticket_purchases.id = ticket_payments.purchase_id").
		Joins("INNER JOIN events ON events.id = ticket_purchases.event_id").
		Where("events.organizer_id = ? AND ticket_payments.status = ?", organizerID, models.TicketPaymentVerified).
		Select("COALESCE(SUM(ticket_payments.amount), 0)").
		Scan(&report.VerifiedRevenue).Error; err != nil {
		return report, err
	}

	report.GrossRevenue = math.Round(report.GrossRevenue*100) / 100
	report.OnlineRevenue = math.Round(report.OnlineRevenue*100) / 100
	report.POSRevenue = math.Round(report.POSRevenue*100) / 100
	report.VerifiedRevenue = math.Round(report.VerifiedRevenue*100) / 100
	report.PlatformFeePercent = s.platformFeePercent
	report.PlatformFees = math.Round(report.GrossRevenue*(s.platformFeePercent/100)*100) / 100
	report.NetIncome = math.Round((report.GrossRevenue-report.PlatformFees)*100) / 100

	return report, nil
}
