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
	ErrInvalidTicketQuantity    = errors.New("invalid ticket quantity")
	ErrTicketSoldOut            = errors.New("ticket type is sold out")
	ErrTicketPurchaseLimit      = errors.New("ticket purchase limit exceeded: maximum 5 tickets per user per ticket type")
	ErrTicketSaleNotActive      = errors.New("ticket sales are not currently open for this ticket type")
	ErrInvalidPurchaseChannel   = errors.New("invalid ticket purchase channel")
	ErrInvalidPaymentType       = errors.New("invalid payment type")
	ErrInvalidPaymentStatus     = errors.New("invalid payment status")
	ErrPaymentAlreadyExists     = errors.New("payment already exists for this purchase")
	ErrTransactionIDRequired    = errors.New("transaction ID is required for non-cash payments")
	ErrInvalidData              = errors.New("Invalid data")
)
