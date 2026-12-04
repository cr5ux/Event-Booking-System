package database

import (
	"event-booking/internal/config"
	"fmt"
	"log"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// Connect opens a pooled connection to Postgres using GORM.
// It will automatically create the target database if it does not exist.
func Connect(cfg *config.Config) (*gorm.DB, error) {
	// 1. Connect to the default "postgres" database to create the target DB if needed
		adminDSN := fmt.Sprintf(
			"host=%s user=%s password=%s dbname=postgres port=%s sslmode=disable",
			cfg.DBHost,
			cfg.DBUser,
			cfg.DBPassword,
			cfg.DBPort,
		)

	adminDB, err := gorm.Open(postgres.Open(adminDSN), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to postgres admin database: %w", err)
	}

	// Check if the target database already exists
	var exists bool
	checkSQL := `SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = ?)`
	if err := adminDB.Raw(checkSQL, cfg.DBName).Scan(&exists).Error; err != nil {
		return nil, fmt.Errorf("failed to check if database exists: %w", err)
	}

	if !exists {
		// Create the database (double quotes protect against special characters / case sensitivity)
		createSQL := fmt.Sprintf(`CREATE DATABASE "%s"`, cfg.DBName)
		if err := adminDB.Exec(createSQL).Error; err != nil {
			return nil, fmt.Errorf("failed to create database %s: %w", cfg.DBName, err)
		}
		log.Printf("Database %q created successfully", cfg.DBName)
	}

	// Close the admin connection
	if sqlDB, err := adminDB.DB(); err == nil {
		_ = sqlDB.Close()
	}

	// 2. Now connect to the real database
	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=disable TimeZone=UTC",
		cfg.DBHost, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBPort,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}

	// Configure connection pool
	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("failed to get underlying sql.DB: %w", err)
	}

	sqlDB.SetMaxIdleConns(10)
	sqlDB.SetMaxOpenConns(100)

	return db, nil
}

// AutoMigrate validates the connection and applies schema migrations.
func AutoMigrate(db *gorm.DB) error {
	if err := ValidateDatabaseConnection(db); err != nil {
		return fmt.Errorf("database validation failed: %w", err)
	}

	return SafeMigrate(db)
}

// ValidateDatabaseConnection pings the database to confirm it is reachable.
func ValidateDatabaseConnection(db *gorm.DB) error {
	sqlDB, err := db.DB()
	if err != nil {
		return fmt.Errorf("failed to get underlying sql.DB: %w", err)
	}

	if err := sqlDB.Ping(); err != nil {
		return fmt.Errorf("database connection failed: %w", err)
	}

	return nil
}
