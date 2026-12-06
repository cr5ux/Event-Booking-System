package models

type AdminOverview struct {
	OrganizersCount         int64   `json:"organizers_count"`
	UsersCount              int64   `json:"users_count"`
	EventsCount             int64   `json:"events_count"`
	PublishedEventsCount    int64   `json:"published_events_count"`
	PurchasesCount          int64   `json:"purchases_count"`
	ConfirmedPurchasesCount int64   `json:"confirmed_purchases_count"`
	PaymentsCount           int64   `json:"payments_count"`
	PendingPaymentsCount    int64   `json:"pending_payments_count"`
	VerifiedRevenue         float64 `json:"verified_revenue"`
	ScansCount              int64   `json:"scans_count"`
}

type AdminEventFilter struct {
	OrganizerID string `form:"organizer_id" json:"organizer_id"`
	Status      string `form:"status" json:"status"`
	Search      string `form:"search" json:"search"`
}

type AdminScanFilter struct {
	Status string `form:"status" json:"status"`
	Search string `form:"search" json:"search"`
}

