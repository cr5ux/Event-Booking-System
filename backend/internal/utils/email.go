package utils

import (
	"fmt"
	"net"
	"net/smtp"
	"strings"

	"event-booking/internal/config"
)

// SendEmail sends a plain-text email through the configured SMTP server.
// SMTP is optional: if it is not configured, delivery is skipped.
func SendEmail(cfg *config.Config, to, subject, body string) error {
	if cfg == nil || strings.TrimSpace(cfg.SMTPHost) == "" {
		return nil
	}

	to = strings.TrimSpace(to)
	if to == "" {
		return nil
	}

	fromName := strings.TrimSpace(cfg.SMTPFromName)
	from := strings.TrimSpace(cfg.SMTPFrom)
	if from == "" {
		from = "noreply@localhost"
	}

	fromHeader := from
	if fromName != "" {
		fromHeader = fmt.Sprintf("%s <%s>", fromName, from)
	}

	headers := []string{
		fmt.Sprintf("From: %s", fromHeader),
		fmt.Sprintf("To: %s", to),
		fmt.Sprintf("Subject: %s", subject),
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
	}
	message := strings.Join(headers, "\r\n") + "\r\n\r\n" + body

	addr := net.JoinHostPort(cfg.SMTPHost, cfg.SMTPPort)
	var auth smtp.Auth
	if cfg.SMTPUser != "" {
		auth = smtp.PlainAuth("", cfg.SMTPUser, cfg.SMTPPassword, cfg.SMTPHost)
	}

	return smtp.SendMail(addr, auth, from, []string{to}, []byte(message))
}
