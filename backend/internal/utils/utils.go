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
	case errors.Is(err, models.ErrPasswordPolicy),
		errors.Is(err, models.ErrInvalidEmail),
		errors.Is(err, models.ErrInvalidUsername):
		return http.StatusBadRequest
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
