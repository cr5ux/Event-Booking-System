package services

import (
	"context"
	"event-booking/internal/models"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func (s *ticketService) CreatePurchase(ctx context.Context, actorID, actorRole string, input models.CreateTicketPurchaseInput) (models.TicketPurchase, error) {

	var channel models.TicketPurchaseChannel
	switch models.Role(actorRole) {
	case models.RoleAttendee:
		channel = models.TicketPurchaseOnline
	case models.RolePOS:
		channel = models.TicketPurchasePOS
	case models.RoleOrganizer, models.RoleAdmin, models.RoleScanner:
		return models.TicketPurchase{}, models.ErrForbidden
	default:
		return models.TicketPurchase{}, models.ErrForbidden
	}

	if input.Quantity < 1 || input.Quantity > models.MaxTicketsPerUserPerType {
		return models.TicketPurchase{}, models.ErrInvalidTicketQuantity
	}

	paymentMethod, paymentRef, err := validatePaymentMethodAndReference(input.PaymentType, input.PaymentReference)
	if err != nil {
		return models.TicketPurchase{}, err
	}

	var purchase models.TicketPurchase

	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {

		var ticketType models.TicketType
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", input.TicketTypeID).
			First(&ticketType).Error; err != nil {
			return err
		}

		if ticketType.EventID != input.EventID {
			return gorm.ErrRecordNotFound
		}

		if !ticketType.Active {
			return models.ErrInvalidStatus
		}

		now := time.Now().UTC()
		if ticketType.SaleStart != nil && now.Before(*ticketType.SaleStart) {
			return models.ErrTicketSaleNotActive
		}
		if ticketType.SaleEnd != nil && now.After(*ticketType.SaleEnd) {
			return models.ErrTicketSaleNotActive
		}

		var event models.Event
		if err := tx.Where("id = ?", input.EventID).
			First(&event).Error; err != nil {
			return err
		}

		if event.Status != models.EventPublished {
			return models.ErrInvalidStatus
		}

		if event.StartTime.Before(now) {
			return models.ErrEventPassed
		}
		var purchased int64
		if err := tx.Model(&models.TicketPurchase{}).
			Where("ticket_type_id = ? AND buyer_id = ? AND status != ?", ticketType.ID, input.BuyerID, models.TicketStatusCancelled).
			Select("COALESCE(SUM(quantity), 0)").Scan(&purchased).Error; err != nil {
			return err
		}

		if purchased+int64(input.Quantity) > models.MaxTicketsPerUserPerType {
			return models.ErrTicketPurchaseLimit
		}

		if ticketType.SoldQuantity+input.Quantity > ticketType.Quantity {
			return models.ErrTicketSoldOut
		}

		ticketCode, err := GenerateTicketCode(tx)
		if err != nil {
			return err
		}

		purchase = models.TicketPurchase{
			ID:           uuid.NewString(),
			TicketCode:   ticketCode,
			TicketTypeID: ticketType.ID,
			EventID:      input.EventID,
			BuyerID:      input.BuyerID,
			SoldByID:     &actorID,
			Channel:      channel,
			Quantity:     input.Quantity,
			UnitPrice:    ticketType.Price,
			TotalAmount:  ticketType.Price * float64(input.Quantity),
			Status:       models.TicketStatusConfirmed,
			CreatedAt:    now,
			UpdatedAt:    now,
		}

		if err := tx.Create(&purchase).Error; err != nil {
			return err
		}

		if err := tx.Model(&ticketType).Updates(map[string]interface{}{
			"sold_quantity": ticketType.SoldQuantity + input.Quantity,
			"updated_at":    now,
		}).Error; err != nil {
			return err
		}

		payment := models.TicketPayment{
			ID:            uuid.NewString(),
			PurchaseID:    purchase.ID,
			PaymentMethod: models.TicketPaymentMethod(paymentMethod),
			TransactionID: paymentRef,
			Amount:        purchase.TotalAmount,
			Status:        models.TicketPaymentPending,
			CreatedAt:     now,
			UpdatedAt:     now,
		}

		return tx.Create(&payment).Error
	})

	return purchase, err
}

func (s *ticketService) GetPurchase(ctx context.Context, purchaseID, userID, actorRole string) (models.TicketPurchase, error) {
	var purchase models.TicketPurchase
	query := s.db.WithContext(ctx).Where("id = ?", purchaseID)

	switch models.Role(actorRole) {
	case models.RoleAttendee:
		query = query.Where("buyer_id = ?", userID)

	case models.RolePOS:
		query = query.Where("(sold_by_id = ? OR buyer_id = ?)", userID, userID)

	case models.RoleOrganizer, models.RoleAdmin:

	default:
		return models.TicketPurchase{}, models.ErrForbidden
	}

	if err := query.First(&purchase).Error; err != nil {
		return models.TicketPurchase{}, err
	}

	return purchase, nil
}

func (s *ticketService) ListPurchases(ctx context.Context, userID, organizerID, actorRole string) ([]models.TicketPurchase, error) {
	var values []models.TicketPurchase
	query := s.db.WithContext(ctx)

	switch models.Role(actorRole) {
	case models.RoleAttendee:
		query = query.Where("buyer_id = ?", userID)

	case models.RolePOS:
		query = query.Where("sold_by_id = ?", userID)

	case models.RoleOrganizer:
		query = query.Where("event_id IN (?)",
			s.db.Model(&models.Event{}).
				Select("id").
				Where("organizer_id = ?", organizerID),
		)

	case models.RoleAdmin:

	default:
		return nil, models.ErrForbidden
	}

	if err := query.
		Order("created_at DESC").
		Find(&values).Error; err != nil {
		return nil, err
	}

	if values == nil {
		values = []models.TicketPurchase{}
	}

	return values, nil
}

func (s *ticketService) CancelPurchase(ctx context.Context, purchaseID, userID, actorRole string) error {

	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {

		var purchase models.TicketPurchase
		query := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", purchaseID)

		switch models.Role(actorRole) {
		case models.RoleAttendee:
			query = query.Where("buyer_id = ?", userID)

		case models.RolePOS:
			query = query.Where("sold_by_id = ? AND channel = ?", userID, models.TicketPurchasePOS)

		case models.RoleOrganizer, models.RoleAdmin:
			// Allowed cancellation at the service layer.

		default:
			return models.ErrForbidden
		}

		if err := query.First(&purchase).Error; err != nil {
			return err
		}

		if purchase.Status == models.TicketStatusCancelled {
			return nil
		}

		var ticketType models.TicketType
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", purchase.TicketTypeID).
			First(&ticketType).Error; err != nil {
			return err
		}

		if err := tx.Model(&purchase).Updates(map[string]interface{}{
			"status":     models.TicketStatusCancelled,
			"updated_at": time.Now(),
		}).Error; err != nil {
			return err
		}

		return tx.Model(&ticketType).
			Update("sold_quantity", ticketType.SoldQuantity-purchase.Quantity).
			Error
	})
}
