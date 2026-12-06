package models

import "time"

type Organizer struct {
	ID          string    `json:"id" gorm:"primaryKey;type:uuid"`
	Name        string    `json:"name" gorm:"not null"`
	Description string    `json:"description" gorm:"not null"`
	CreatedAt   time.Time `json:"createdAt" gorm:"not null"`
	UpdatedAt   time.Time `json:"updatedAt" gorm:"not null"`

	Events []Event `json:"events,omitempty" gorm:"foreignKey:OrganizerID;references:ID"`
	Users  []User  `json:"users,omitempty" gorm:"foreignKey:OrganizerID;references:ID"`
}

type CreateOrganizerInput struct {
	OrganizerUser
	CompanyName string `json:"company_name"`
	Description string `json:"description" `
}
type UpdateOrganizerInput struct {
	Name        string `json:"name"`
	Description string `json:"description" `
}

type OrganizerUser struct {
	Name     string `json:"name" binding:"required"`
	UserName string `json:"username" binding:"required"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

type OrganizerFinancialReport struct {
	TotalEvents        int64   `json:"total_events"`
	PublishedEvents    int64   `json:"published_events"`
	TotalTicketsSold   int64   `json:"total_tickets_sold"`
	OnlineTicketsSold  int64   `json:"online_tickets_sold"`
	POSTicketsSold     int64   `json:"pos_tickets_sold"`
	OnlineRevenue      float64 `json:"online_revenue"`
	POSRevenue         float64 `json:"pos_revenue"`
	GrossRevenue       float64 `json:"gross_revenue"`
	VerifiedRevenue    float64 `json:"verified_revenue"`
	PlatformFeePercent float64 `json:"platform_fee_percent"`
	PlatformFees       float64 `json:"platform_fees"`
	NetIncome          float64 `json:"net_income"`
}
