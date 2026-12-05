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
	ErrInvalidStatus            = errors.New("invalid Status")
	ErrCannotBeCancelled        = errors.New("event cannot be cancelled in its current status")
	ErrCannotBeCompeleted       = errors.New("only published events can be completed")
	ErrInvalidDate              = errors.New("Invalid Date")
	ErrForbidden                = errors.New("Forbidden")
)
