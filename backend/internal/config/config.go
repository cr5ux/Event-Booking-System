package config

import (
	"os"
	"strconv"
	"time"
)

// Config holds runtime configuration loaded from the environment.
type Config struct {
	DBHost     string
	DBPort     string
	DBUser     string
	DBPassword string
	DBName     string

	RedisHost     string
	RedisPort     string
	RedisPassword string

	RabbitMQHost     string
	RabbitMQPort     string
	RabbitMQUser     string
	RabbitMQPassword string

	ServerPort    string
	GinMode       string
	FrontendURL   string
	SecureCookies bool

	AccessTokenSecret  string
	RefreshTokenSecret string
	EncryptionKey      string

	AccessTokenTTL                 time.Duration
	RefreshTokenTTL                time.Duration
	PasswordMinLength              int
	LockoutMaxAttempts             int
	LockoutDuration                time.Duration
	EmailVerificationTTL           time.Duration
	PasswordResetTTL               time.Duration
	InviteTTL                      time.Duration
	AuthRateLimitPerMinute         int
	BootstrapPlatformAdminEmail    string
	BootstrapPlatformAdminPassword string
	BootstrapPlatformAdminUsername string
	BootstrapPlatformAdminName     string
	BootstrapPlatformAdminMFA      bool
	SMTPHost                       string
	SMTPPort                       string
	SMTPUser                       string
	SMTPPassword                   string
	SMTPFrom                       string
	SMTPFromName                   string
}

func Load() *Config {
	return &Config{
		DBHost:     getEnv("DB_HOST", "localhost"),
		DBPort:     getEnv("DB_PORT", "5432"),
		DBUser:     getEnvRequired("DB_USER"),
		DBPassword: getEnvRequired("DB_PASSWORD"),
		DBName:     getEnvRequired("DB_NAME"),

		RedisHost:     getEnv("REDIS_HOST", "localhost"),
		RedisPort:     getEnv("REDIS_PORT", "6379"),
		RedisPassword: getEnv("REDIS_PASSWORD", ""),

		RabbitMQHost:     getEnv("RABBITMQ_HOST", "localhost"),
		RabbitMQPort:     getEnv("RABBITMQ_PORT", "5672"),
		RabbitMQUser:     getEnvRequired("RABBITMQ_USER"),
		RabbitMQPassword: getEnvRequired("RABBITMQ_PASSWORD"),

		ServerPort:    getEnv("SERVER_PORT", "8080"),
		GinMode:       getEnv("GIN_MODE", "debug"),
		FrontendURL:   getEnv("FRONTEND_URL", "http://localhost:3000"),
		SecureCookies: getEnvBool("SECURE_COOKIES", false),

		AccessTokenSecret:  getEnvRequired("ACCESS_TOKEN_SECRET"),
		RefreshTokenSecret: getEnvRequired("REFRESH_TOKEN_SECRET"),
		EncryptionKey:      getEnv("ENCRYPTION_KEY", ""),

		AccessTokenTTL:                 time.Duration(getEnvInt("ACCESS_TOKEN_TTL_MINUTES", 15)) * time.Minute,
		RefreshTokenTTL:                time.Duration(getEnvInt("REFRESH_TOKEN_TTL_DAYS", 7)) * 24 * time.Hour,
		PasswordMinLength:              getEnvInt("PASSWORD_MIN_LENGTH", 12),
		LockoutMaxAttempts:             getEnvInt("LOCKOUT_MAX_ATTEMPTS", 5),
		LockoutDuration:                time.Duration(getEnvInt("LOCKOUT_DURATION_MINUTES", 15)) * time.Minute,
		EmailVerificationTTL:           time.Duration(getEnvInt("EMAIL_VERIFICATION_TTL_HOURS", 24)) * time.Hour,
		PasswordResetTTL:               time.Duration(getEnvInt("PASSWORD_RESET_TTL_MINUTES", 60)) * time.Minute,
		InviteTTL:                      time.Duration(getEnvInt("INVITE_TTL_HOURS", 168)) * time.Hour,
		AuthRateLimitPerMinute:         getEnvInt("AUTH_RATE_LIMIT_PER_MINUTE", 20),
		BootstrapPlatformAdminEmail:    getEnv("BOOTSTRAP_ADMIN_EMAIL", ""),
		BootstrapPlatformAdminPassword: getEnv("BOOTSTRAP_ADMIN_PASSWORD", ""),
		BootstrapPlatformAdminUsername: getEnv("BOOTSTRAP_ADMIN_USERNAME", ""),
		BootstrapPlatformAdminName:     getEnv("BOOTSTRAP_ADMIN_DISPLAY_NAME", "Platform Admin"),
		BootstrapPlatformAdminMFA:      getEnvBool("BOOTSTRAP_ADMIN_ENABLED", false),

		SMTPHost:     getEnv("SMTP_HOST", ""),
		SMTPPort:     getEnv("SMTP_PORT", "587"),
		SMTPUser:     getEnv("SMTP_USER", ""),
		SMTPPassword: getEnv("SMTP_PASSWORD", ""),
		SMTPFrom:     getEnv("SMTP_FROM", "noreply@localhost"),
		SMTPFromName: getEnv("SMTP_FROM_NAME", "Event Booking"),
	}
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

func getEnvRequired(key string) string {
	value := os.Getenv(key)
	if value == "" {
		panic("Required environment variable " + key + " is not set")
	}
	return value
}

func getEnvInt(key string, defaultValue int) int {
	value := os.Getenv(key)
	if value == "" {
		return defaultValue
	}
	parsed, err := strconv.Atoi(value)
	if err != nil {
		return defaultValue
	}
	return parsed
}

func getEnvBool(key string, defaultValue bool) bool {
	value := os.Getenv(key)
	if value == "" {
		return defaultValue
	}
	parsed, err := strconv.ParseBool(value)
	if err != nil {
		return defaultValue
	}
	return parsed
}
