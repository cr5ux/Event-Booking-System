package handlers

import (
	"net/http"

	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"

	"github.com/gin-gonic/gin"
)

func ScanTicketHandler(ticketService services.TicketService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var input models.ScanTicketInput
		if err := c.ShouldBindJSON(&input); err != nil {
			middleware.GetResponseHelper().SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
			return
		}

		scan, err := ticketService.ScanTicket(
			c.Request.Context(),
			c.GetString(middleware.ContextUserID),
			c.GetString(middleware.ContextRole),
			input,
		)
		if err != nil {
			middleware.GetResponseHelper().SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
			return
		}

		middleware.GetResponseHelper().SendSuccess(c, http.StatusOK, scan, models.AuditActionCreateSuccess)
	}
}
