package utils

import (
	"fmt"
	"net"
	"regexp"
	"strings"
	"time"

	"golang.org/x/text/language"
	_ "time/tzdata"
)

var (
	validDomainLabel = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$`)
)

// ValidateTimezone validates an IANA timezone identifier.
func ValidateTimezone(timezone string) bool {
	timezone = strings.TrimSpace(timezone)
	if timezone == "" {
		return false
	}

	_, err := time.LoadLocation(timezone)
	return err == nil
}

// ValidateLocale validates a BCP 47 locale tag, such as "en" or "en-US".
func ValidateLocale(locale string) bool {
	locale = strings.TrimSpace(locale)
	if locale == "" {
		return false
	}

	tag, err := language.Parse(locale)
	if err != nil {
		return false
	}

	return tag.String() == locale
}

// NormalizeAllowedDomains validates, lowercases, trims, and deduplicates
// allowed email domains.
func NormalizeAllowedDomains(domains []string) ([]string, error) {
	normalized := make([]string, 0, len(domains))
	seen := make(map[string]struct{}, len(domains))

	for _, domain := range domains {
		domain = strings.ToLower(strings.TrimSpace(domain))
		domain = strings.TrimSuffix(domain, ".")

		if domain == "" {
			return nil, fmt.Errorf("allowed email domain cannot be empty")
		}

		if strings.ContainsAny(domain, "@/:*") {
			return nil, fmt.Errorf("invalid email domain %q", domain)
		}

		if len(domain) > 253 {
			return nil, fmt.Errorf("email domain exceeds 253 characters")
		}

		if net.ParseIP(domain) != nil {
			return nil, fmt.Errorf("IP addresses are not allowed: %q", domain)
		}

		labels := strings.Split(domain, ".")
		if len(labels) < 2 {
			return nil, fmt.Errorf("domain must contain at least two labels: %q", domain)
		}

		for _, label := range labels {
			if len(label) == 0 || len(label) > 63 ||
				!validDomainLabel.MatchString(label) {
				return nil, fmt.Errorf("invalid domain label in %q", domain)
			}
		}

		if _, exists := seen[domain]; exists {
			continue
		}

		seen[domain] = struct{}{}
		normalized = append(normalized, domain)
	}

	return normalized, nil
}
