package models

import "time"

type TicketScanStatus string

const (
	TicketScanStatusValid           TicketScanStatus = "VALID"
	TicketScanStatusInvalid         TicketScanStatus = "INVALID"
	TicketScanStatusAlreadyUsed     TicketScanStatus = "ALREADY_USED"
	TicketScanStatusCancelled       TicketScanStatus = "CANCELLED"
	TicketScanStatusEventInvalid    TicketScanStatus = "EVENT_INVALID"
	TicketScanStatusPaymentPending  TicketScanStatus = "PAYMENT_PENDING"
	TicketScanStatusPaymentRejected TicketScanStatus = "PAYMENT_REJECTED"
)

type TicketScan struct {
	ID         string           `json:"id" gorm:"type:uuid;primaryKey"`
	TicketCode string           `json:"ticket_code" gorm:"type:varchar(16);not null;index"`
	PurchaseID *string          `json:"purchase_id,omitempty" gorm:"type:uuid;index"`
	EventID    *string          `json:"event_id,omitempty" gorm:"type:uuid;index"`
	ScannerID  string           `json:"scanner_id" gorm:"type:uuid;not null;index"`
	Status     TicketScanStatus `json:"status" gorm:"type:varchar(20);not null;index"`
	ScannedAt  time.Time        `json:"scanned_at" gorm:"not null;autoCreateTime"`
}

type ScanTicketInput struct {
	TicketCode string `json:"ticket_code" binding:"required"`
}
