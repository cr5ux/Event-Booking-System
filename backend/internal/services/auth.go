package services

import (
	"context"
	"errors"
	"time"

	"event-booking/internal/config"
	"event-booking/internal/models"
	"event-booking/internal/utils"

	"gorm.io/gorm"
)

// interface AuthService defines the methods for authentication services.
type AuthService interface {
	Login(context context.Context, identifier, password string) (models.AuthenticationResponseDTO, error)
	ForgetPassword(context context.Context, email string) error
	ResetPassword(context context.Context, input models.ResetPasswordDTO) error
	ChangePassword(context context.Context, userID string, input models.ChangePasswordDTO) error
	Logout(context context.Context, userID string) error
}

// struct authService implements the AuthService interface.
type authService struct {
	db          *gorm.DB
	userService UserService
	cfg         *config.Config
}

// constructor NewAuthService creates a new instance of authService and returns it as an AuthService interface.
func NewAuthService(db *gorm.DB, userService UserService, cfg *config.Config) AuthService {
	return &authService{db: db, userService: userService, cfg: cfg}
}

// login method takes a username and password, authenticates the user, and returns a JWT token if successful. It returns an error if authentication fails.
func (s *authService) Login(context context.Context, identifier, password string) (models.AuthenticationResponseDTO, error) {
	user, err := s.userService.GetUserByIdentifier(context, identifier)
	if err != nil {
		return models.AuthenticationResponseDTO{}, err
	}

	var credentials models.Credentials
	if err := s.db.WithContext(context).Where("user_id = ?", user.ID).First(&credentials).Error; err != nil {
		return models.AuthenticationResponseDTO{}, err
	}

	now := time.Now().UTC()
	if credentials.LockedUntil != nil && credentials.LockedUntil.After(now) {
		return models.AuthenticationResponseDTO{}, models.ErrAccountTemporarilyLocked
	}

	if !utils.CheckPassword(credentials.PasswordHash, password) {
		credentials.FailedAttempts++

		maxAttempts := s.cfg.LockoutMaxAttempts
		if maxAttempts < 1 {
			maxAttempts = 5
		}

		if credentials.FailedAttempts >= maxAttempts {
			lockedUntil := now.Add(s.cfg.LockoutDuration)
			credentials.LockedUntil = &lockedUntil
		}

		if err := s.db.WithContext(context).Save(&credentials).Error; err != nil {
			return models.AuthenticationResponseDTO{}, err
		}

		return models.AuthenticationResponseDTO{}, models.ErrInvalidCredentials
	}

	jwtConfig := utils.NewJWTConfig(s.cfg)
	claims := utils.JWTClaims{
		UserID:      user.ID,
		Email:       user.Email,
		Role:        user.Role,
		OrganizerID: user.OrganizerID,
	}

	accessToken, err := jwtConfig.CreateAccessToken(claims)
	if err != nil {
		return models.AuthenticationResponseDTO{}, err
	}

	refreshToken, err := jwtConfig.CreateRefreshToken(claims)
	if err != nil {
		return models.AuthenticationResponseDTO{}, err
	}

	refreshHash, err := utils.HashOpaqueToken(refreshToken)
	if err != nil {
		return models.AuthenticationResponseDTO{}, err
	}

	credentials.LastLoginAt = &now
	credentials.FailedAttempts = 0
	credentials.LockedUntil = nil
	credentials.RefreshTokenHash = refreshHash

	if err := s.db.WithContext(context).Save(&credentials).Error; err != nil {
		return models.AuthenticationResponseDTO{}, err
	}

	AuthUser := models.AuthenticatedUserResponse{
		UserID:      user.ID,
		UserName:    user.UserName,
		Email:       user.Email,
		Role:        user.Role,
		OrganizerID: user.OrganizerID,
	}

	return models.AuthenticationResponseDTO{
		AuthenticatedUserResponse: AuthUser,
		AccessToken:               accessToken,
		RefreshToken:              refreshToken,
		AccessExpiresAt:           now.Add(jwtConfig.AccessTokenTTL()),
		RefreshExpiresAt:          now.Add(jwtConfig.RefreshTokenTTL()),
	}, nil
}

// forgetPassword method takes an email address, generates a password reset token, and sends it to the user's email. It returns an error if the process fails.
func (s *authService) ForgetPassword(context context.Context, email string) error {
	email, err := utils.NormalizeEmail(email)
	if err != nil {
		return nil
	}

	user, err := s.userService.GetUserByIdentifier(context, email)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}

	token, err := utils.GenerateOpaqueToken(32)
	if err != nil {
		return err
	}

	tokenHash, err := utils.HashOpaqueToken(token)
	if err != nil {
		return err
	}

	resetTTL := s.cfg.PasswordResetTTL
	if resetTTL <= 0 {
		resetTTL = time.Hour
	}

	expiresAt := time.Now().UTC().Add(resetTTL)

	//send the token via email

	return s.db.WithContext(context).Model(&models.Credentials{}).Where("user_id = ?", user.ID).Updates(map[string]interface{}{"reset_token_hash": tokenHash, "reset_token_expires_at": expiresAt}).Error

}

// resetPassword method takes a reset token and a new password, verifies the token, and updates the user's password. It returns an error if the process fails.
func (s *authService) ResetPassword(context context.Context, input models.ResetPasswordDTO) error {
	if err := utils.ValidatePasswordPolicy(input.NewPassword, s.cfg.PasswordMinLength); err != nil {
		return err
	}

	tokenHash, err := utils.HashOpaqueToken(input.Token)
	if err != nil {
		return err
	}

	var credentials models.Credentials
	if err := s.db.WithContext(context).Where("reset_token_hash = ? AND reset_token_expires_at > ?", time.Now().UTC(), tokenHash).First(&credentials).Error; err != nil {
		return models.ErrInvalidResetToken
	}

	passwordHash, err := utils.HashPassword(input.NewPassword)
	if err != nil {
		return err
	}

	credentials.PasswordHash = passwordHash
	credentials.ResetTokenHash = ""
	credentials.ResetTokenExpiresAt = nil
	credentials.RefreshTokenHash = ""
	credentials.FailedAttempts = 0
	credentials.LockedUntil = nil

	return s.db.WithContext(context).Save(&credentials).Error
}

// changePassword method takes a user ID, old password, and new password, verifies the old password, and updates the user's password. It returns an error if the process fails.
func (s *authService) ChangePassword(context context.Context, userID string, input models.ChangePasswordDTO) error {

	var credentials models.Credentials
	if err := s.db.WithContext(context).Where("user_id = ?", userID).First(&credentials).Error; err != nil {
		return err
	}

	if !utils.CheckPassword(credentials.PasswordHash, input.OldPassword) {
		return models.ErrIncorrectCurrentPassword
	}

	if err := utils.ValidatePasswordPolicy(input.NewPassword, s.cfg.PasswordMinLength); err != nil {
		return err
	}

	passwordHash, err := utils.HashPassword(input.NewPassword)
	if err != nil {
		return err
	}

	credentials.PasswordHash = passwordHash
	credentials.RefreshTokenHash = ""
	credentials.ResetTokenHash = ""
	credentials.ResetTokenExpiresAt = nil
	credentials.FailedAttempts = 0
	credentials.LockedUntil = nil

	return s.db.WithContext(context).Save(&credentials).Error
}

// logout method takes a user ID and invalidates JWT token. It returns an error if the process fails.
func (s *authService) Logout(context context.Context, userID string) error {
	return s.db.WithContext(context).Model(&models.Credentials{}).Where("user_id = ?", userID).Update("refresh_token_hash", "").Error
}
