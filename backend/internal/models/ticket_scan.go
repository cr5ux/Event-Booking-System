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

type AttendanceRecord struct {
	ScanID      string                `json:"scan_id"`
	TicketCode  string                `json:"ticket_code"`
	PurchaseID  string                `json:"purchase_id"`
	EventID     string                `json:"event_id"`
	EventTitle  string                `json:"event_title"`
	BuyerID     string                `json:"buyer_id"`
	BuyerName   string                `json:"buyer_name"`
	BuyerEmail  string                `json:"buyer_email"`
	Quantity    int                   `json:"quantity"`
	Channel     TicketPurchaseChannel `json:"channel"`
	ScannerID   string                `json:"scanner_id"`
	ScannerName string                `json:"scanner_name"`
	ScannedAt   time.Time             `json:"scanned_at"`
}

type EventAttendanceSummary struct {
	EventID          string `json:"event_id"`
	EventTitle       string `json:"event_title"`
	Venue            string `json:"venue"`
	ValidScans       int64  `json:"valid_scans"`
	CheckedInTickets int64  `json:"checked_in_tickets"`
}

type AttendanceSummary struct {
	TotalValidScans  int64                    `json:"total_valid_scans"`
	CheckedInTickets int64                    `json:"checked_in_tickets"`
	ByEvent          []EventAttendanceSummary `json:"by_event"`
	Records          []AttendanceRecord       `json:"records"`
}
