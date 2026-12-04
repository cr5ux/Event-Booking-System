package database

import (
	"event-booking/internal/models"
	"fmt"
	"log"

	"gorm.io/gorm"
)

// SafeMigrate runs GORM AutoMigrate for every registered model.
// Register new models here. Referenced tables should come first.
func SafeMigrate(db *gorm.DB) error {
	registeredModels := []any{
		&models.User{},
		&models.Credentials{},
		&models.Organizer{},
		&models.Event{},
	}

	for _, model := range registeredModels {

		if err := db.AutoMigrate(model); err != nil {
			return fmt.Errorf("failed to migrate %T: %w", model, err)
		}
		log.Printf("Successfully migrated %T", model)

	}

	log.Println("Database migration completed successfully")
	return nil
}
