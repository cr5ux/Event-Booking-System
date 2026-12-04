package models

import "time"

type Role string

const (
	RoleAdmin     Role = "admin"
	RoleOrganizer Role = "organizer"
	RoleAttendee  Role = "attendee"
	RolePOS       Role = "pos"
	RoleScanner   Role = "scanner"
)

func (r *Role) IsValid() bool {
	if r == nil {
		return false
	}

	switch *r {
	case RoleAdmin, RoleOrganizer, RoleAttendee, RolePOS, RoleScanner:
		return true
	default:
		return false
	}
}

//user struct represents a user in the system with fields for ID, Name, UserName, Email, Password, Role, and OrganizerID. It includes JSON tags for serialization and GORM tags for database mapping.
type User struct {
	ID          string    `json:"id" gorm:"primaryKey"`
	Name        string    `json:"name" gorm:"not null"`
	UserName    string    `json:"username" gorm:"unique;not null"`
	Email       string    `json:"email" gorm:"unique;not null"`
	Role        Role      `json:"role" gorm:"not null"`
	OrganizerID string    `json:"organizer_id" gorm:"not null"`
	CreatedAt   time.Time `json:"created_at" gorm:"not null"`
	UpdatedAt   time.Time `json:"updated_at" gorm:"not null"`
}

//createUserInput struct represents the input data required to create a new user, including Name, UserName, Email, Password, Role, and OrganizerID. It includes JSON tags for serialization and validation tags for input validation.
type CreateUserInput struct {
	Name        string `json:"name" binding:"required"`
	UserName    string `json:"username" binding:"required"`
	Email       string `json:"email" binding:"required,email"`
	Password    string `json:"password" binding:"required"`
	Role        Role   `json:"role" binding:"required"`
	OrganizerID string `json:"organizer_id" binding:"required"`
}

//filter
type UserFilter struct {
	Role        string  `form:"role" json:"role"`
	OrganizerID *string `form:"organizer_id" json:"organizer_id"`
	Search      string  `form:"search" json:"search"`
	Page        int     `form:"page" json:"page"`
	PerPage     int     `form:"per_page" json:"per_page"`
}
