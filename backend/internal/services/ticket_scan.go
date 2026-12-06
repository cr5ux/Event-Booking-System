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
