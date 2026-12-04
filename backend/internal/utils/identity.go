package utils

import (
	"strings"
	"unicode"

	"event-booking/internal/models"
)

// NormalizeEmail trims and lowercases an email address.
func NormalizeEmail(email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	parts := strings.Split(email, "@")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" || strings.ContainsAny(email, " \t") || !strings.Contains(parts[1], ".") {
		return "", models.ErrInvalidEmail
	}
	return email, nil
}

// NormalizeUsername trims, lowercases, and checks the allowed character set.
func NormalizeUsername(username string) (string, error) {
	username = strings.ToLower(strings.TrimSpace(username))
	if len(username) < 3 || len(username) > 32 {
		return "", models.ErrInvalidUsername
	}
	for _, r := range username {
		if unicode.IsLower(r) || unicode.IsDigit(r) || r == '.' || r == '_' || r == '-' {
			continue
		}
		return "", models.ErrInvalidUsername
	}
	return username, nil
}
