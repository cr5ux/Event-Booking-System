package main

import (
	"event-booking/internal/config"
	"event-booking/internal/database"
	"event-booking/internal/handlers"
	"event-booking/internal/middleware"
	"log"
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"

)

func main() {
	// Load environment variables from .env when present.
	envPaths := []string{".env", "../.env"}
	var existingEnvPaths []string
	for _, path := range envPaths {
		if _, err := os.Stat(path); err == nil {
			existingEnvPaths = append(existingEnvPaths, path)
		}
	}
	if len(existingEnvPaths) > 0 {
		if err := godotenv.Load(existingEnvPaths...); err != nil {
			log.Printf("Failed to load .env files: %v", err)
		}
	} else {
		log.Println("No .env file found, using system environment variables")
	}

	// Initialize configuration.
	cfg := config.Load()

	// Set Gin mode.
	gin.SetMode(cfg.GinMode)

	// Initialize database.
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	// Run database migrations.
	if err := database.AutoMigrate(db); err != nil {
		log.Fatal("Failed to run database migrations:", err)
	}

	// Bootstrap initial platform admin when enabled.
	if err := database.BootstrapPlatformAdmin(db, cfg); err != nil {
		log.Fatal("Failed to bootstrap platform admin:", err)
	}

	// Register global validators for Gin binding.
	middleware.SetupGlobalValidators()

	// Initialize Gin router.
	router := gin.New()

	// Global middleware.
	router.Use(middleware.CORS(cfg.FrontendURL, "http://localhost:3000"))

	router.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))

	// Health check endpoint.
	router.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":   "ok",
			"database": "connected",
		})
	})

	// Register application routes.
	handlers.SetupRoutes(router, db, cfg)

	// Start server.
	port := cfg.ServerPort
	log.Printf("Server starting on port %s", port)
	if err := router.Run(":" + port); err != nil {
		log.Fatalf("Failed to start server on :%s: %v (if address already in use, run `make free-port`)", port, err)
	}
}
