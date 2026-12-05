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
