package utils

import (
	"errors"
	"time"

	"event-booking/internal/config"
	"event-booking/internal/models"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

type JWTClaims struct {
	UserID      string      `json:"UserID"`
	Email       string      `json:"Email"`
	Role        models.Role `json:"Role"`
	OrganizerID string      `json:"OrganizerID"`
	jwt.RegisteredClaims
}

type JWTConfig struct {
	accessTokenSecret  string
	refreshTokenSecret string
	accessTokenTTL     time.Duration
	refreshTokenTTL    time.Duration
}

func NewJWTConfig(cfg *config.Config) *JWTConfig {
	accessTTL := cfg.AccessTokenTTL
	if accessTTL <= 0 {
		accessTTL = 15 * time.Minute
	}
	refreshTTL := cfg.RefreshTokenTTL
	if refreshTTL <= 0 {
		refreshTTL = 7 * 24 * time.Hour
	}
	return &JWTConfig{
		accessTokenSecret:  cfg.AccessTokenSecret,
		refreshTokenSecret: cfg.RefreshTokenSecret,
		accessTokenTTL:     accessTTL,
		refreshTokenTTL:    refreshTTL,
	}
}

func (s *JWTConfig) AccessTokenTTL() time.Duration  { return s.accessTokenTTL }
func (s *JWTConfig) RefreshTokenTTL() time.Duration { return s.refreshTokenTTL }

func (s *JWTConfig) CreateAccessToken(claims JWTClaims) (string, error) {
	claims.RegisteredClaims = jwt.RegisteredClaims{
		ID:        uuid.NewString(),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(s.accessTokenTTL)),
		IssuedAt:  jwt.NewNumericDate(time.Now()),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(s.accessTokenSecret))
}

func (s *JWTConfig) CreateRefreshToken(claims JWTClaims) (string, error) {
	claims.RegisteredClaims = jwt.RegisteredClaims{
		ID:        uuid.NewString(),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(s.refreshTokenTTL)),
		IssuedAt:  jwt.NewNumericDate(time.Now()),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(s.refreshTokenSecret))
}

func (s *JWTConfig) ValidateAccessToken(token string) (JWTClaims, error) {
	return validateToken(token, s.accessTokenSecret)
}

func (s *JWTConfig) ValidateRefreshToken(token string) (JWTClaims, error) {
	return validateToken(token, s.refreshTokenSecret)
}

func validateToken(tokenString, key string) (JWTClaims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &JWTClaims{}, func(token *jwt.Token) (any, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return []byte(key), nil
	})
	if err != nil {
		return JWTClaims{}, err
	}
	claims, ok := token.Claims.(*JWTClaims)
	if !ok || !token.Valid {
		return JWTClaims{}, errors.New("invalid token claims")
	}
	return *claims, nil
}
