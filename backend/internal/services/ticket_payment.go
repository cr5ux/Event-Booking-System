package services

import (
	"context"
	"event-booking/internal/models"
	"strings"
	"time"

	"github.com/google/uuid"
)

func validatePaymentMethodAndReference(paymentMethod, reference string) (string, string, error) {
	method := strings.TrimSpace(paymentMethod)
	if method == "" {
		return "", "", models.ErrInvalidPaymentType
	}

	ref := strings.TrimSpace(reference)
	if !strings.EqualFold(method, string(models.TicketPaymentCash)) && ref == "" {
		return "", "", models.ErrTransactionIDRequired
	}

	return method, ref, nil
}

func (s *ticketService) CreatePayment(ctx context.Context, userID, actorRole string, input models.CreateTicketPaymentInput) (models.TicketPayment, error) {
	var purchase models.TicketPurchase
	query := s.db.WithContext(ctx).Where("id = ?", input.PurchaseID)

	switch models.Role(actorRole) {
	case models.RoleAttendee:
		query = query.Where("buyer_id = ? AND channel = ?", userID, models.TicketPurchaseOnline)

	case models.RolePOS:
		query = query.Where("channel = ? AND sold_by_id = ?", models.TicketPurchasePOS, userID)

	case models.RoleOrganizer, models.RoleAdmin:
		// Admin and organizer can create/update payment records where needed.

	default:
		return models.TicketPayment{}, models.ErrForbidden
	}

	if err := query.First(&purchase).Error; err != nil {
		return models.TicketPayment{}, err
	}

	method, ref, err := validatePaymentMethodAndReference(input.PaymentMethod, input.Reference)
	if err != nil {
		return models.TicketPayment{}, err
	}

	if input.Amount <= 0 {
		return models.TicketPayment{}, models.ErrInvalidTicketQuantity
	}

	var count int64
	if err := s.db.WithContext(ctx).
		Model(&models.TicketPayment{}).
		Where("purchase_id = ?", purchase.ID).
		Count(&count).Error; err != nil {
		return models.TicketPayment{}, err
	}

	if count > 0 {
		return models.TicketPayment{}, models.ErrPaymentAlreadyExists
	}

	payment := models.TicketPayment{
		ID:            uuid.NewString(),
		PurchaseID:    purchase.ID,
		PaymentMethod: models.TicketPaymentMethod(method),
		TransactionID: ref,
		Amount:        input.Amount,
		Status:        models.TicketPaymentPending,
	}

	if err := s.db.WithContext(ctx).Create(&payment).Error; err != nil {
		return models.TicketPayment{}, err
	}

	return payment, nil
}

func (s *ticketService) GetPayment(ctx context.Context, paymentID, userID, actorRole string) (models.TicketPayment, error) {
	var payment models.TicketPayment
	query := s.db.WithContext(ctx).Where("id = ?", paymentID)

	switch models.Role(actorRole) {
	case models.RoleAttendee:
		query = query.Where("purchase_id IN (?)", s.db.Model(&models.TicketPurchase{}).
			Select("id").
			Where("buyer_id = ?", userID),
		)

	case models.RolePOS:
		query = query.Where("purchase_id IN (?)",
			s.db.Model(&models.TicketPurchase{}).
				Select("id").
				Where("channel = ? AND sold_by_id = ?", models.TicketPurchasePOS, userID),
		)

	case models.RoleOrganizer, models.RoleAdmin:
		// Allowed.
	default:
		return models.TicketPayment{}, models.ErrForbidden
	}

	if err := query.First(&payment).Error; err != nil {
		return models.TicketPayment{}, err
	}

	return payment, nil
}

func (s *ticketService) ListPayments(ctx context.Context, userID, organizerID, actorRole string) ([]models.TicketPayment, error) {
	var values []models.TicketPayment
	query := s.db.WithContext(ctx)

	switch models.Role(actorRole) {
	case models.RoleAttendee:
		query = query.Where(
			"purchase_id IN (?)",
			s.db.Model(&models.TicketPurchase{}).
				Select("id").
				Where("buyer_id = ?", userID),
		)

	case models.RolePOS:
		query = query.Where(
			"purchase_id IN (?)",
			s.db.Model(&models.TicketPurchase{}).
				Select("id").
				Where("channel = ? AND sold_by_id = ?", models.TicketPurchasePOS, userID),
		)

	case models.RoleOrganizer:
		query = query.Where(
			"purchase_id IN (?)",
			s.db.Model(&models.TicketPurchase{}).
				Select("id").
				Where(
					"event_id IN (?)",
					s.db.Model(&models.Event{}).
						Select("id").
						Where("organizer_id = ?", organizerID),
				),
		)

	case models.RoleAdmin:
		// Admin can list all payments.

	default:
		return nil, models.ErrForbidden
	}

	if err := query.
		Order("created_at DESC").
		Find(&values).Error; err != nil {
		return nil, err
	}

	if values == nil {
		values = []models.TicketPayment{}
	}

	return values, nil
}

func (s *ticketService) VerifyPayment(ctx context.Context, organizerID, verifierID, actorRole string, input models.VerifyTicketPaymentInput) (models.TicketPayment, error) {

	if actorRole == string(models.RoleAttendee) || actorRole == string(models.RoleAdmin) {
		return models.TicketPayment{}, models.ErrForbidden

	}
	payment, err := s.GetPayment(ctx, input.PaymentID, verifierID, actorRole)
	if err != nil {
		return models.TicketPayment{}, err
	}

	if payment.Status != models.TicketPaymentPending {
		return models.TicketPayment{}, models.ErrInvalidStatus
	}

	purchase, err := s.GetPurchase(ctx, payment.PurchaseID, verifierID, actorRole)
	if err != nil {
		return models.TicketPayment{}, err
	}

	if purchase.Status == models.TicketStatusCancelled {
		return models.TicketPayment{}, models.ErrTicketCancelled
	}

	if models.Role(actorRole) != models.RoleAdmin {
		var event models.Event
		if err := s.db.WithContext(ctx).
			Where("id = ? AND organizer_id = ?", purchase.EventID, organizerID).
			First(&event).Error; err != nil {
			return models.TicketPayment{}, err
		}
	}

	now := time.Now()

	payment.Status = models.TicketPaymentVerified
	payment.VerificationNote = input.Note
	payment.VerifiedByID = &verifierID
	payment.VerifiedAt = &now
	payment.UpdatedAt = now

	if err := s.db.WithContext(ctx).Save(&payment).Error; err != nil {
		return models.TicketPayment{}, err
	}

	return payment, nil
}

func (s *ticketService) ListUnverifiedPayments(ctx context.Context, organizerID, actorRole string) ([]models.TicketPayment, error) {
	var payments []models.TicketPayment
	query := s.db.WithContext(ctx).Where("status = ?", models.TicketPaymentPending)

	if models.Role(actorRole) == models.RoleOrganizer || models.Role(actorRole) == models.RolePOS || models.Role(actorRole) == models.RoleScanner {
		query = query.Where("purchase_id IN (?)",
			s.db.Model(&models.TicketPurchase{}).
				Select("id").
				Where(
					"event_id IN (?) AND sold_by_id ? ",
					s.db.Model(&models.Event{}).
						Select("id").
						Where("organizer_id = ?", organizerID),
				),
		)
	}
	if err := query.
		Order("created_at ASC").
		Find(&payments).Error; err != nil {
		return nil, err
	}

	if payments == nil {
		payments = []models.TicketPayment{}
	}

	return payments, nil
}
