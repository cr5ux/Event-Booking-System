package handlers

import (
	"net/http"

	"event-booking/internal/config"
	"event-booking/internal/database"
	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(router *gin.Engine, db *gorm.DB, cfg *config.Config) {

	jwt := utils.NewJWTConfig(cfg)

	userService := services.NewUserService(db)
	userHandler := NewUserHandler(userService)

	authService := services.NewAuthService(db, userService, cfg)
	authHandler := NewAuthHandler(authService)

	organizerService := services.NewOrganizerService(db, userService, cfg.PlatformFeePercent)
	organizerHandler := NewOrganizerHandler(organizerService)

	eventService := services.NewEventService(db, userService)
	eventHandler := NewEventHandler(eventService)

	ticketService := services.NewTicketService(db, eventService)
	ticketHandler := NewTicketHandler(ticketService)

	adminService := services.NewAdminService(db, cfg.PlatformFeePercent)
	adminHandler := NewAdminHandler(adminService)

	api := router.Group("/api")
	api.Use(middleware.CORS(cfg.FrontendURL))
	{
		api.GET("/health", Health(db))

		public := api.Group("/auth")
		{
			public.POST("/register", userHandler.RegisterUser)
			public.POST("/login/:identifier", authHandler.Login)
			public.POST("/forgot-password/:email", authHandler.ForgotPassword)
			public.POST("/reset-password", authHandler.ResetPassword)
			public.POST("/organizer/register", organizerHandler.CreateOrganizer)
		}

		protected := api.Group("")
		protected.Use(middleware.RequireAuth(jwt))
		{
			authRoutes := protected.Group("/auth")
			{
				authRoutes.POST("/logout", authHandler.Logout)
				authRoutes.PUT("/password", authHandler.ChangePassword)
			}

			users := protected.Group("/users")
			{
				users.POST("/staff", middleware.RequireRole(models.RoleOrganizer), userHandler.RegisterStaff)
				users.GET("", middleware.RequireRole(models.RoleOrganizer, models.RoleAdmin), userHandler.ListUsers)
				users.GET("/identifier/:identifier", middleware.RequireRole(models.RoleOrganizer, models.RoleAdmin), userHandler.GetUserByIdentifier)
				users.GET("/:id", middleware.RequireRole(models.RoleOrganizer, models.RoleAdmin), userHandler.GetUserByID)
			}

			organizer := protected.Group("/organizer")
			organizer.GET("", organizerHandler.ListOrganizers)

			organizer.Use(middleware.RequireRole(models.RoleOrganizer))
			{
				organizer.GET("/financial-report", organizerHandler.GetFinancialReport)
				organizer.GET("/:id", organizerHandler.GetOrganizer)
				organizer.GET("/members", userHandler.GetOrganizerMembers)
				organizer.PUT("", organizerHandler.UpdateOrganizer)

				organizer.POST("/register/staff", userHandler.RegisterStaff)
			}

			events := protected.Group("/events")
			events.GET("", middleware.RequireRole(models.RoleOrganizer, models.RolePOS, models.RoleAttendee), eventHandler.ListEventsByOrganizer)

			events.Use(middleware.RequireRole(models.RoleOrganizer))
			{
				events.POST("", eventHandler.CreateEvent)

				events.GET("/:id", eventHandler.GetEventByID)
				events.PUT("/:id", eventHandler.UpdateEvent)

				events.PUT("/:id/publish", eventHandler.PublishEvent)
				events.PUT("/:id/cancel", eventHandler.CancelEvent)
				events.PUT("/:id/complete", eventHandler.CompleteEvent)

				events.PUT("/:id/staff/:userID", eventHandler.AssignEventStaff)
			}

			ticketTypes := protected.Group("/ticket-types")
			ticketTypes.GET("/list/:eventID", middleware.RequireRole(models.RoleOrganizer, models.RolePOS, models.RoleAttendee), ticketHandler.ListTicketTypes)

			ticketTypes.Use(middleware.RequireRole(models.RoleOrganizer))
			{
				ticketTypes.POST("", ticketHandler.CreateTicketType)
				ticketTypes.GET("/:ticketTypeID/:eventID", ticketHandler.GetTicketType)
				ticketTypes.PUT("", ticketHandler.UpdateTicketType)
				ticketTypes.DELETE("/:ticketTypeID/:eventID", ticketHandler.DeleteTicketType)
			}

			purchases := protected.Group("/ticket-purchases")
			{
				purchases.POST("/events", middleware.RequireRole(models.RoleAttendee, models.RolePOS), ticketHandler.CreatePurchase)
				purchases.GET("", ticketHandler.ListPurchases)
				purchases.GET("/:purchaseID", ticketHandler.GetPurchase)
				purchases.PUT("/:purchaseID/cancel", ticketHandler.CancelPurchase)
			}

			payments := protected.Group("/ticket-payments")
			{
				payments.POST("", ticketHandler.CreatePayment)
				payments.GET("", ticketHandler.ListPayments)
				payments.GET("/:paymentID", ticketHandler.GetPayment)
				payments.PUT("/verify", middleware.RequireRole(models.RoleOrganizer, models.RolePOS, models.RoleScanner), ticketHandler.VerifyPayment)
				payments.GET("/unverified", middleware.RequireRole(models.RoleOrganizer, models.RolePOS, models.RoleScanner), ticketHandler.ListUnverifiedPayments)
			}
			ticketScans := protected.Group("/ticket-scans")
			ticketScans.GET("/attendance", GetAttendanceHandler(ticketService))
			ticketScans.Use(middleware.RequireRole(models.RoleScanner))
			{
				ticketScans.POST("", ScanTicketHandler(ticketService))
				ticketScans.GET("", ListScannerScansHandler(ticketService))
			}

			admin := protected.Group("/admin")
			admin.Use(middleware.RequireRole(models.RoleAdmin))
			{
				admin.GET("/overview", adminHandler.GetOverview)
				admin.GET("/events", adminHandler.ListEvents)
				admin.GET("/events/:eventID/ticket-types", adminHandler.ListEventTicketTypes)
				admin.GET("/scans", adminHandler.ListScans)
			}

		}
	}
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
