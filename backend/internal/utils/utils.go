package utils

import (
	"errors"
	"net/http"

	"event-booking/internal/models"

	"gorm.io/gorm"
)

// DomainStatus maps a domain sentinel error to an HTTP status code.
func DomainStatus(err error) int {
	if err == nil {
		return http.StatusOK
	}

	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		return http.StatusNotFound
	case errors.Is(err, gorm.ErrDuplicatedKey):
		return http.StatusConflict
	case errors.Is(err, models.ErrInvalidCredentials):
		return http.StatusUnauthorized
	case errors.Is(err, models.ErrAccountTemporarilyLocked):
		return http.StatusTooManyRequests
	case errors.Is(err, models.ErrForbidden):
		return http.StatusForbidden
	case errors.Is(err, models.ErrPasswordPolicy),
		errors.Is(err, models.ErrInvalidEmail),
		errors.Is(err, models.ErrInvalidUsername),
		errors.Is(err, models.ErrInvalidResetToken),
		errors.Is(err, models.ErrIncorrectCurrentPassword),
		errors.Is(err, models.ErrInvalidRole),
		errors.Is(err, models.ErrInvalidStatus),
		errors.Is(err, models.ErrInvalidDate),
		errors.Is(err, models.ErrInvalidTicketQuantity),
		errors.Is(err, models.ErrInvalidPurchaseChannel),
		errors.Is(err, models.ErrInvalidPaymentType),
		errors.Is(err, models.ErrInvalidPaymentStatus),
		errors.Is(err, models.ErrTransactionIDRequired),
		errors.Is(err, models.ErrInvalidData), errors.Is(err, models.ErrEventPassed):
		return http.StatusBadRequest
	case errors.Is(err, models.ErrCannotBeCancelled),
		errors.Is(err, models.ErrCannotBeCompeleted),
		errors.Is(err, models.ErrTicketSoldOut),
		errors.Is(err, models.ErrTicketPurchaseLimit),
		errors.Is(err, models.ErrTicketSaleNotActive),
		errors.Is(err, models.ErrPaymentAlreadyExists):
		return http.StatusConflict
	default:
		return http.StatusInternalServerError
	}
}

// Coalesce returns the first non-empty string.
func Coalesce(values ...string) string {
	for _, value := range values {
		if value != "" {
			return value
		}
	}
	return ""
}
