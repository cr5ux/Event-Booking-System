package models

import "time"

const MaxTicketsPerUserPerType = 5

type TicketPurchaseChannel string

const (
	TicketPurchaseOnline TicketPurchaseChannel = "online"
	TicketPurchasePOS    TicketPurchaseChannel = "pos"
)

type TicketPaymentStatus string

const (
	TicketPaymentPending  TicketPaymentStatus = "pending"
	TicketPaymentVerified TicketPaymentStatus = "verified"
	TicketPaymentRejected TicketPaymentStatus = "rejected"
)

type TicketStatus string

const (
	TicketStatusReserved  TicketStatus = "reserved"
	TicketStatusConfirmed TicketStatus = "confirmed"
	TicketStatusCancelled TicketStatus = "cancelled"
)

type TicketPaymentMethod string

const (
	TicketPaymentCBE  TicketPaymentMethod = "CBE"
	TicketPaymentCash TicketPaymentMethod = "Cash"
)

type TicketType struct {
	ID           string     `json:"id" gorm:"type:uuid;primaryKey"`
	EventID      string     `json:"event_id" gorm:"type:uuid;not null;index"`
	Name         string     `json:"name" gorm:"type:varchar(255);not null"`
	Price        float64    `json:"price" gorm:"type:numeric(12,2);not null;default:0"`
	Quantity     int        `json:"quantity" gorm:"not null;default:0"`
	SoldQuantity int        `json:"sold_quantity" gorm:"not null;default:0"`
	Description  string     `json:"description" gorm:"type:text"`
	Active       bool       `json:"active" gorm:"not null;default:true"`
	SaleStart    *time.Time `json:"sale_start,omitempty"`
	SaleEnd      *time.Time `json:"sale_end,omitempty"`
	CreatedAt    time.Time  `json:"created_at" gorm:"not null;autoCreateTime"`
	UpdatedAt    time.Time  `json:"updated_at" gorm:"not null;autoUpdateTime"`
}

type CreateTicketTypeInput struct {
	EventID     string     `json:"event_id" binding:"required"`
	Name        string     `json:"name" binding:"required"`
	Price       float64    `json:"price" binding:"gte=0"`
	Quantity    int        `json:"quantity" binding:"required,gte=0"`
	Description string     `json:"description"`
	Active      *bool      `json:"active,omitempty"`
	SaleStart   *time.Time `json:"sale_start,omitempty"`
	SaleEnd     *time.Time `json:"sale_end,omitempty"`
}

type UpdateTicketTypeInput struct {
	EventID      string     `json:"event_id" binding:"required"`
	TicketTypeID string     `json:"ticket_type_id" binding:"required"`
	Name         *string    `json:"name,omitempty"`
	Price        *float64   `json:"price,omitempty"`
	Quantity     *int       `json:"quantity,omitempty"`
	Description  *string    `json:"description,omitempty"`
	Active       *bool      `json:"active,omitempty"`
	SaleStart    *time.Time `json:"sale_start,omitempty"`
	SaleEnd      *time.Time `json:"sale_end,omitempty"`
}

type TicketPurchase struct {
	ID           string                `json:"id" gorm:"type:uuid;primaryKey"`
	TicketCode   string                `json:"ticket_code" gorm:"type:varchar(16);not null;uniqueIndex"`
	TicketTypeID string                `json:"ticket_type_id" gorm:"type:uuid;not null;index"`
	EventID      string                `json:"event_id" gorm:"type:uuid;not null;index"`
	BuyerID      string                `json:"buyer_id" gorm:"type:uuid;not null;index"`
	SoldByID     *string               `json:"sold_by_id,omitempty" gorm:"type:uuid;index"`
	Channel      TicketPurchaseChannel `json:"channel" gorm:"type:varchar(20);not null;index"`
	Quantity     int                   `json:"quantity" gorm:"not null"`
	UnitPrice    float64               `json:"unit_price" gorm:"type:numeric(12,2);not null"`
	TotalAmount  float64               `json:"total_amount" gorm:"type:numeric(12,2);not null"`
	Status       TicketStatus          `json:"status" gorm:"type:varchar(20);not null;default:reserved"`
	CreatedAt    time.Time             `json:"created_at" gorm:"not null;autoCreateTime"`
	UpdatedAt    time.Time             `json:"updated_at" gorm:"not null;autoUpdateTime"`
}

type CreateTicketPurchaseInput struct {
	EventID          string `json:"event_id" binding:"required"`
	TicketTypeID     string `json:"ticket_type_id" binding:"required"`
	Quantity         int    `json:"quantity" binding:"required,gte=1"`
	BuyerID          string `json:"buyer_id,omitempty"`
	PaymentType      string `json:"payment_type" binding:"required"`
	PaymentReference string `json:"payment_reference,omitempty"`
}

type TicketPayment struct {
	ID               string              `json:"id" gorm:"type:uuid;primaryKey"`
	PurchaseID       string              `json:"purchase_id" gorm:"type:uuid;not null;uniqueIndex"`
	PaymentMethod    TicketPaymentMethod `json:"payment_method" gorm:"type:varchar(255);index"`
	TransactionID    string              `json:"transaction_id,omitempty" gorm:"type:varchar(255);index"`
	Amount           float64             `json:"amount" gorm:"type:numeric(12,2);not null"`
	Status           TicketPaymentStatus `json:"status" gorm:"type:varchar(20);not null;default:pending"`
	VerificationNote string              `json:"verification_note" gorm:"type:text"`
	VerifiedByID     *string             `json:"verified_by_id,omitempty" gorm:"type:uuid"`
	VerifiedAt       *time.Time          `json:"verified_at,omitempty"`
	CreatedAt        time.Time           `json:"created_at" gorm:"not null;autoCreateTime"`
	UpdatedAt        time.Time           `json:"updated_at" gorm:"not null;autoUpdateTime"`
}

type CreateTicketPaymentInput struct {
	PurchaseID    string  `json:"purchase_id" binding:"required"`
	PaymentMethod string  `json:"payment_method" binding:"required"`
	Reference     string  `json:"reference,omitempty"`
	Amount        float64 `json:"amount" binding:"required,gt=0"`
}

type VerifyTicketPaymentInput struct {
	PaymentID string `json:"payment_id" binding:"required"`
	Note      string `json:"note,omitempty"`
}
