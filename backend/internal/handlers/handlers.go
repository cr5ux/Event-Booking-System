package handlers

import (
	"event-booking/internal/config"
	"event-booking/internal/database"
	"event-booking/internal/middleware"
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(router *gin.Engine, db *gorm.DB, cfg *config.Config) {

	api := router.Group("/api")
	api.Use(middleware.CORS(cfg.FrontendURL))

	api.GET("/health", Health(db))
}

func Health(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		status := http.StatusOK
		dbStatus := "connected"
		if err := database.ValidateDatabaseConnection(db); err != nil {
			dbStatus = "disconnected"
			status = http.StatusServiceUnavailable
		}

		c.JSON(status, gin.H{
			"status":   statusText(status),
			"database": dbStatus,
		})
	}
}

func statusText(status int) string {
	if status == http.StatusOK {
		return "ok"
	}
	return "unavailable"
}
