package models

import (
	"time"
)

//Credential structs used in auth.go services

type Credentials struct {
	UserID              string     `json:"user_id" gorm:"primaryKey;size:36"`
	PasswordHash        string     `json:"-" gorm:"not null"`
	LastLoginAt         *time.Time `json:"last_login_at,omitempty"`
	FailedAttempts      int        `json:"failed_attempts" gorm:"not null;default:0"`
	LockedUntil         *time.Time `json:"locked_until,omitempty"`
	ResetTokenHash      string     `json:"-" gorm:"index"`
	ResetTokenExpiresAt *time.Time `json:"reset_token_expires_at,omitempty"`
	RefreshTokenHash    string     `json:"-" gorm:"index"`
	CreatedAt           time.Time  `json:"created_at" gorm:"not null"`
	UpdatedAt           time.Time  `json:"updated_at" gorm:"not null"`
}

type ChangePasswordDTO struct {
	OldPassword string `json:"oldPassword" binding:"required"`
	NewPassword string `json:"newPassword" binding:"required"`
}

type ResetPasswordDTO struct {
	Token       string `json:"token" binding:"required"`
	NewPassword string `json:"newPassword" binding:"required"`
}

type AuthenticationResponseDTO struct {
	AuthenticatedUserResponse
	AccessToken      string    `json:"access_token"`
	RefreshToken     string    `json:"refresh_token"`
	AccessExpiresAt  time.Time `json:"access_expires_at"`
	RefreshExpiresAt time.Time `json:"refresh_expires_at"`
}

type AuthenticatedUserResponse struct {
	UserID      string `json:"userID"`
	UserName    string `json:"userName"`
	Email       string `json:"email"`
	Role        Role   `json:"role"`
	OrganizerID string `json:"organizerID"`
}
