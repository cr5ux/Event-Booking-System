package models

import "errors"

var (
	ErrInvalidEmail             = errors.New("invalid email")
	ErrInvalidUsername          = errors.New("invalid username")
	ErrPasswordPolicy           = errors.New("password does not meet policy")
	ErrAccountTemporarilyLocked = errors.New("account is temporarily locked")
	ErrInvalidCredentials       = errors.New("invalid credentials")
	ErrInvalidResetToken        = errors.New("invalid or expired reset token")
	ErrIncorrectCurrentPassword = errors.New("current password is incorrect")
	ErrInvalidRole              = errors.New("Invalid Role")
)
