package services

import (
	"context"
	"crypto/rand"
	"strings"
	"time"

	"event-booking/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const ticketCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

func GenerateTicketCode(db *gorm.DB) (string, error) {

	for i := 0; i < 20; i++ {
		bytes := make([]byte, 12)
		if _, err := rand.Read(bytes); err != nil {
			return "", err
		}
		code := make([]byte, len(bytes))
		for i, b := range bytes {
			code[i] = ticketCodeAlphabet[int(b)%len(ticketCodeAlphabet)]
		}

		value := string(code)
		var count int64
		if err := db.Model(&models.TicketPurchase{}).Where("ticket_code = ?", value).Count(&count).Error; err != nil {
			return "", err
		}
		if count == 0 {
			return value, nil
		}
	}
	return "", models.ErrInvalidData
}

func (s *ticketService) ScanTicket(
	ctx context.Context,
	scannerID string,
	organizerID string,
	actorRole string,
	input models.ScanTicketInput,
) (models.TicketScan, error) {
	if models.Role(actorRole) != models.RoleScanner {
		return models.TicketScan{}, models.ErrForbidden
	}

	code := strings.ToUpper(strings.TrimSpace(input.TicketCode))
	if code == "" {
		return models.TicketScan{}, models.ErrInvalidData
	}

	var scan models.TicketScan

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		scan = models.TicketScan{
			ID:         uuid.NewString(),
			TicketCode: code,
			ScannerID:  scannerID,
			Status:     models.TicketScanStatusInvalid,
			ScannedAt:  time.Now(),
		}

		// Find and lock the purchase.
		var purchase models.TicketPurchase
		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("ticket_code = ?", code).
			First(&purchase).Error

		if err == gorm.ErrRecordNotFound {
			return tx.Create(&scan).Error
		}
		if err != nil {
			return err
		}

		events, err := s.eventService.GetEventByID(ctx, organizerID, purchase.EventID)
		if err != nil {
			return err
		}

		now := time.Now()
		if now.Before(events.StartTime) || now.After(events.EndTime) {
			return models.ErrInvalidDate
		}

		scan.PurchaseID = &purchase.ID
		scan.EventID = &purchase.EventID

		if purchase.Status == models.TicketStatusCancelled {
			scan.Status = models.TicketScanStatusCancelled
			return tx.Create(&scan).Error
		}

		if purchase.Status != models.TicketStatusConfirmed {
			scan.Status = models.TicketScanStatusInvalid
			return tx.Create(&scan).Error
		}

		// Find and lock the payment.
		var payment models.TicketPayment
		err = tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("purchase_id = ?", purchase.ID).
			First(&payment).Error

		if err == gorm.ErrRecordNotFound {
			payment = models.TicketPayment{
				ID:            uuid.NewString(),
				PurchaseID:    purchase.ID,
				PaymentMethod: models.TicketPaymentCBE,
				Amount:        purchase.TotalAmount,
				Status:        models.TicketPaymentPending,
				CreatedAt:     time.Now(),
				UpdatedAt:     time.Now(),
			}

			if err := tx.Create(&payment).Error; err != nil {
				return err
			}

			scan.Status = models.TicketScanStatusPaymentPending
			return tx.Create(&scan).Error
		}

		if err != nil {
			return err
		}

		switch payment.Status {
		case models.TicketPaymentPending:
			scan.Status = models.TicketScanStatusPaymentPending
			return tx.Create(&scan).Error

		case models.TicketPaymentRejected:
			scan.Status = models.TicketScanStatusPaymentRejected
			return tx.Create(&scan).Error

		case models.TicketPaymentVerified:
			// Continue validation.

		default:
			scan.Status = models.TicketScanStatusInvalid
			return tx.Create(&scan).Error
		}

		// Validate the event.
		var event models.Event
		err = tx.Where("id = ?", purchase.EventID).First(&event).Error

		if err == gorm.ErrRecordNotFound {
			scan.Status = models.TicketScanStatusInvalid
			return tx.Create(&scan).Error
		}
		if err != nil {
			return err
		}

		if event.Status != models.EventPublished {
			scan.Status = models.TicketScanStatusEventInvalid
			return tx.Create(&scan).Error
		}

		// Prevent repeated use.
		var previousValidScan int64
		if err := tx.Model(&models.TicketScan{}).
			Where("purchase_id = ? AND status = ?", purchase.ID,
				models.TicketScanStatusValid).
			Count(&previousValidScan).Error; err != nil {
			return err
		}

		if previousValidScan > 0 {
			scan.Status = models.TicketScanStatusAlreadyUsed
			return tx.Create(&scan).Error
		}

		scan.Status = models.TicketScanStatusValid
		return tx.Create(&scan).Error
	})

	return scan, err
}

func (s *ticketService) ListScannerScans(
	ctx context.Context,
	scannerID string,
	actorRole string,
) ([]models.TicketScan, error) {
	if models.Role(actorRole) != models.RoleScanner {
		return nil, models.ErrForbidden
	}

	var scans []models.TicketScan
	if err := s.db.WithContext(ctx).
		Where("scanner_id = ?", scannerID).
		Order("scanned_at DESC").
		Limit(100).
		Find(&scans).Error; err != nil {
		return nil, err
	}
	if scans == nil {
		scans = []models.TicketScan{}
	}
	return scans, nil
}

func (s *ticketService) GetAttendance(
	ctx context.Context,
	userID string,
	organizerID string,
	actorRole string,
	eventID string,
) (models.AttendanceSummary, error) {
	summary := models.AttendanceSummary{
		ByEvent: []models.EventAttendanceSummary{},
		Records: []models.AttendanceRecord{},
	}

	query := s.db.WithContext(ctx).
		Table("ticket_scans").
		Joins("INNER JOIN ticket_purchases ON ticket_purchases.id = ticket_scans.purchase_id").
		Joins("INNER JOIN events ON events.id = ticket_scans.event_id").
		Where("ticket_scans.status = ?", models.TicketScanStatusValid)

	if trimmedEventID := strings.TrimSpace(eventID); trimmedEventID != "" {
		query = query.Where("ticket_scans.event_id = ?", trimmedEventID)
	}

	switch models.Role(actorRole) {
	case models.RoleAdmin:
		// Platform-wide attendance across all events.
	case models.RoleOrganizer:
		query = query.Where("events.organizer_id = ?", organizerID)
	case models.RolePOS:
		query = query.Where("ticket_purchases.sold_by_id = ?", userID)
	case models.RoleScanner:
		query = query.Where("ticket_scans.scanner_id = ?", userID)
	case models.RoleAttendee:
		query = query.Where("ticket_purchases.buyer_id = ?", userID)
	default:
		return summary, models.ErrForbidden
	}

	type rawAttendanceRow struct {
		ScanID     string                       `gorm:"column:scan_id"`
		TicketCode string                       `gorm:"column:ticket_code"`
		PurchaseID string                       `gorm:"column:purchase_id"`
		EventID    string                       `gorm:"column:event_id"`
		EventTitle string                       `gorm:"column:event_title"`
		Venue      string                       `gorm:"column:venue"`
		BuyerID    string                       `gorm:"column:buyer_id"`
		Quantity   int                          `gorm:"column:quantity"`
		Channel    models.TicketPurchaseChannel `gorm:"column:channel"`
		ScannerID  string                       `gorm:"column:scanner_id"`
		ScannedAt  time.Time                    `gorm:"column:scanned_at"`
	}

	var rows []rawAttendanceRow
	if err := query.
		Select(
			"ticket_scans.id AS scan_id",
			"ticket_scans.ticket_code AS ticket_code",
			"ticket_purchases.id AS purchase_id",
			"events.id AS event_id",
			"events.title AS event_title",
			"events.venue AS venue",
			"ticket_purchases.buyer_id AS buyer_id",
			"ticket_purchases.quantity AS quantity",
			"ticket_purchases.channel AS channel",
			"ticket_scans.scanner_id AS scanner_id",
			"ticket_scans.scanned_at AS scanned_at",
		).
		Order("ticket_scans.scanned_at DESC").
		Scan(&rows).Error; err != nil {
		return summary, err
	}

	if len(rows) == 0 {
		return summary, nil
	}

	userIDSet := make(map[string]struct{})
	for _, r := range rows {
		if r.BuyerID != "" {
			userIDSet[r.BuyerID] = struct{}{}
		}
		if r.ScannerID != "" {
			userIDSet[r.ScannerID] = struct{}{}
		}
	}

	userIDs := make([]string, 0, len(userIDSet))
	for id := range userIDSet {
		userIDs = append(userIDs, id)
	}

	userMap := make(map[string]models.User, len(userIDs))
	if len(userIDs) > 0 {
		var users []models.User
		if err := s.db.WithContext(ctx).Where("id IN ?", userIDs).Find(&users).Error; err == nil {
			for _, u := range users {
				userMap[u.ID] = u
			}
		}
	}

	eventAggMap := make(map[string]*models.EventAttendanceSummary)
	eventOrder := make([]string, 0)

	for _, r := range rows {
		buyer := userMap[r.BuyerID]
		scanner := userMap[r.ScannerID]

		record := models.AttendanceRecord{
			ScanID:      r.ScanID,
			TicketCode:  r.TicketCode,
			PurchaseID:  r.PurchaseID,
			EventID:     r.EventID,
			EventTitle:  r.EventTitle,
			BuyerID:     r.BuyerID,
			BuyerName:   buyer.Name,
			BuyerEmail:  buyer.Email,
			Quantity:    r.Quantity,
			Channel:     r.Channel,
			ScannerID:   r.ScannerID,
			ScannerName: scanner.Name,
			ScannedAt:   r.ScannedAt,
		}
		summary.Records = append(summary.Records, record)
		summary.TotalValidScans++
		summary.CheckedInTickets += int64(r.Quantity)

		agg, exists := eventAggMap[r.EventID]
		if !exists {
			agg = &models.EventAttendanceSummary{
				EventID:    r.EventID,
				EventTitle: r.EventTitle,
				Venue:      r.Venue,
			}
			eventAggMap[r.EventID] = agg
			eventOrder = append(eventOrder, r.EventID)
		}
		agg.ValidScans++
		agg.CheckedInTickets += int64(r.Quantity)
	}

	for _, id := range eventOrder {
		summary.ByEvent = append(summary.ByEvent, *eventAggMap[id])
	}

	return summary, nil
}
