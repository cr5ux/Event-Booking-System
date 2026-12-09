package services

import (
	"context"
	"strings"
	"time"

	"event-booking/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type TicketService interface {
	CreateTicketType(ctx context.Context, organizerID string, input models.CreateTicketTypeInput) (models.TicketType, error)
	UpdateTicketType(ctx context.Context, organizerID string, input models.UpdateTicketTypeInput) error
	ListTicketTypes(ctx context.Context, organizerID, actorRole, eventID string) ([]models.TicketType, error)
	GetTicketType(ctx context.Context, organizerID, eventID, ticketTypeID string) (models.TicketType, error)
	DeleteTicketType(ctx context.Context, organizerID, eventID, ticketTypeID string) error

	CreatePurchase(ctx context.Context, actorID, actorRole string, input models.CreateTicketPurchaseInput) (models.TicketPurchase, error)
	GetPurchase(ctx context.Context, purchaseID, userID, actorRole string) (models.TicketPurchase, error)
	ListPurchases(ctx context.Context, userID, organizerID, actorRole string) ([]models.TicketPurchase, error)
	CancelPurchase(ctx context.Context, purchaseID, userID, actorRole string) error

	CreatePayment(ctx context.Context, userID, actorRole string, input models.CreateTicketPaymentInput) (models.TicketPayment, error)
	GetPayment(ctx context.Context, paymentID, userID, actorRole string) (models.TicketPayment, error)
	ListPayments(ctx context.Context, userID, organizerID, actorRole string) ([]models.TicketPayment, error)

	VerifyPayment(ctx context.Context, organizerID, verifierID, actorRole string, input models.VerifyTicketPaymentInput) (models.TicketPayment, error)
	ListUnverifiedPayments(ctx context.Context, organizerID, actorRole string) ([]models.TicketPayment, error)

	ScanTicket(ctx context.Context, scannerID, organizerID string, actorRole string, input models.ScanTicketInput) (models.TicketScan, error)
	ListScannerScans(ctx context.Context, scannerID string, actorRole string) ([]models.TicketScan, error)
	GetAttendance(ctx context.Context, userID, organizerID, actorRole, eventID string) (models.AttendanceSummary, error)
}

type ticketService struct {
	db           *gorm.DB
	eventService EventService
}

func NewTicketService(db *gorm.DB, eventService EventService) TicketService {
	return &ticketService{db: db}
}

func (s *ticketService) validateEvent(ctx context.Context, organizerID, eventID string) error {
	var event models.Event

	err := s.db.WithContext(ctx).
		Where("id = ? AND organizer_id = ?", eventID, organizerID).
		First(&event).
		Error

	return err
}

func (s *ticketService) CreateTicketType(ctx context.Context, organizerID string, input models.CreateTicketTypeInput) (models.TicketType, error) {
	if err := s.validateEvent(ctx, organizerID, input.EventID); err != nil {
		return models.TicketType{}, err
	}

	name := strings.TrimSpace(input.Name)
	if name == "" || input.Price < 0 || input.Quantity < 0 {
		return models.TicketType{}, models.ErrInvalidData
	}

	if input.SaleStart != nil && input.SaleEnd != nil && !input.SaleEnd.After(*input.SaleStart) {
		return models.TicketType{}, models.ErrInvalidDate
	}

	active := true
	if input.Active != nil {
		active = *input.Active
	}

	value := models.TicketType{
		ID:          uuid.NewString(),
		EventID:     input.EventID,
		Name:        name,
		Price:       input.Price,
		Quantity:    input.Quantity,
		Description: strings.TrimSpace(input.Description),
		Active:      active,
		SaleStart:   input.SaleStart,
		SaleEnd:     input.SaleEnd,
	}

	if err := s.db.WithContext(ctx).Create(&value).Error; err != nil {
		return models.TicketType{}, err
	}

	return value, nil
}

func (s *ticketService) UpdateTicketType(ctx context.Context, organizerID string, input models.UpdateTicketTypeInput) error {
	if err := s.validateEvent(ctx, organizerID, input.EventID); err != nil {
		return err
	}

	var value models.TicketType
	if err := s.db.WithContext(ctx).
		Where("id = ? AND event_id = ?", input.TicketTypeID, input.EventID).
		First(&value).Error; err != nil {
		return err
	}

	updates := map[string]interface{}{}

	if input.Name != nil {
		name := strings.TrimSpace(*input.Name)
		if name == "" {
			return models.ErrInvalidData
		}
		updates["name"] = name
	}

	if input.Price != nil {
		if *input.Price < 0 {
			return models.ErrInvalidData
		}
		updates["price"] = *input.Price
	}

	if input.Quantity != nil {
		if *input.Quantity < value.SoldQuantity {
			return models.ErrInvalidData
		}
		updates["quantity"] = *input.Quantity
	}

	if input.Description != nil {
		updates["description"] = strings.TrimSpace(*input.Description)
	}

	if input.Active != nil {
		updates["active"] = *input.Active
	}

	effectiveStart := value.SaleStart
	if input.SaleStart != nil {
		effectiveStart = input.SaleStart
		updates["sale_start"] = input.SaleStart
	}

	effectiveEnd := value.SaleEnd
	if input.SaleEnd != nil {
		effectiveEnd = input.SaleEnd
		updates["sale_end"] = input.SaleEnd
	}

	if effectiveStart != nil && effectiveEnd != nil && !effectiveEnd.After(*effectiveStart) {
		return models.ErrInvalidDate
	}

	updates["updated_at"] = time.Now()

	return s.db.WithContext(ctx).Model(&value).Updates(updates).Error
}

func (s *ticketService) ListTicketTypes(ctx context.Context, organizerID, actorRole, eventID string) ([]models.TicketType, error) {
	query := s.db.WithContext(ctx).Where("event_id = ?", eventID)
	role := models.Role(actorRole)

	if role == models.RoleAttendee {
		var event models.Event
		if err := s.db.WithContext(ctx).
			Where("id = ? AND status = ?", eventID, models.EventPublished).
			First(&event).Error; err != nil {
			return nil, err
		}
		query = query.Where("active = ?", true)
	} else {
		if err := s.validateEvent(ctx, organizerID, eventID); err != nil {
			return nil, err
		}
	}

	var values []models.TicketType
	if err := query.
		Order("created_at DESC").
		Find(&values).Error; err != nil {
		return nil, err
	}

	if values == nil {
		values = []models.TicketType{}
	}

	return values, nil
}

func (s *ticketService) GetTicketType(ctx context.Context, organizerID, eventID, ticketTypeID string) (models.TicketType, error) {
	if err := s.validateEvent(ctx, organizerID, eventID); err != nil {
		return models.TicketType{}, err
	}

	var value models.TicketType
	if err := s.db.WithContext(ctx).
		Where("id = ? AND event_id = ?", ticketTypeID, eventID).
		First(&value).Error; err != nil {
		return models.TicketType{}, err
	}

	return value, nil
}

func (s *ticketService) DeleteTicketType(ctx context.Context, organizerID, eventID, ticketTypeID string) error {
	if err := s.validateEvent(ctx, organizerID, eventID); err != nil {
		return err
	}

	var sold int64
	if err := s.db.WithContext(ctx).
		Model(&models.TicketPurchase{}).
		Where("ticket_type_id = ?", ticketTypeID).
		Count(&sold).Error; err != nil {
		return err
	}

	if sold > 0 {
		return models.ErrInvalidStatus
	}

	return s.db.WithContext(ctx).
		Where("id = ? AND event_id = ?", ticketTypeID, eventID).
		Delete(&models.TicketType{}).
		Error
}
