package database

import (
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"event-booking/internal/config"
	"event-booking/internal/models"
	"event-booking/internal/utils"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// BootstrapPlatformAdmin seeds the initial platform admin account on startup
// when BOOTSTRAP_ADMIN_ENABLED=true and no admin account exists yet.
func BootstrapPlatformAdmin(db *gorm.DB, cfg *config.Config) error {
	if !cfg.BootstrapPlatformAdminMFA {
		return nil
	}

	var existingAdminCount int64
	if err := db.Model(&models.User{}).Where("role = ?", models.RoleAdmin).Count(&existingAdminCount).Error; err != nil {
		return fmt.Errorf("failed to check existing platform admin: %w", err)
	}
	if existingAdminCount > 0 {
		log.Println("Platform admin already exists; skipping bootstrap")
		return nil
	}

	email, err := utils.NormalizeEmail(cfg.BootstrapPlatformAdminEmail)
	if err != nil {
		return fmt.Errorf("invalid BOOTSTRAP_ADMIN_EMAIL: %w", err)
	}

	username, err := utils.NormalizeUsername(cfg.BootstrapPlatformAdminUsername)
	if err != nil {
		return fmt.Errorf("invalid BOOTSTRAP_ADMIN_USERNAME: %w", err)
	}

	password := cfg.BootstrapPlatformAdminPassword
	if strings.TrimSpace(password) == "" {
		return errors.New("BOOTSTRAP_ADMIN_PASSWORD must be set when BOOTSTRAP_ADMIN_ENABLED=true")
	}

	minLen := cfg.PasswordMinLength
	if minLen <= 0 {
		minLen = 12
	}
	if err := utils.ValidatePasswordPolicy(password, minLen); err != nil {
		log.Printf("Warning: BOOTSTRAP_ADMIN_PASSWORD does not satisfy password policy (%v); continuing bootstrap", err)
	}

	displayName := strings.TrimSpace(cfg.BootstrapPlatformAdminName)
	if displayName == "" {
		displayName = "Platform Admin"
	}

	var conflict models.User
	err = db.Where("email = ? OR user_name = ?", email, username).First(&conflict).Error
	if err == nil {
		return fmt.Errorf("bootstrap admin conflicts with existing user %q (%s)", conflict.UserName, conflict.Role)
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return fmt.Errorf("failed to check bootstrap user conflict: %w", err)
	}

	passwordHash, err := utils.HashPassword(password)
	if err != nil {
		return fmt.Errorf("failed to hash bootstrap admin password: %w", err)
	}

	now := time.Now().UTC()
	adminUser := models.User{
		ID:          uuid.NewString(),
		Name:        displayName,
		UserName:    username,
		Email:       email,
		Role:        models.RoleAdmin,
		OrganizerID: "",
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	err = db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&adminUser).Error; err != nil {
			return err
		}
		creds := models.Credentials{
			UserID:       adminUser.ID,
			PasswordHash: passwordHash,
			CreatedAt:    now,
			UpdatedAt:    now,
		}
		return tx.Create(&creds).Error
	})
	if err != nil {
		return fmt.Errorf("failed to create bootstrap platform admin: %w", err)
	}

	log.Printf("Bootstrapped platform admin account @%s (%s)", adminUser.UserName, adminUser.Email)
	return nil
}

