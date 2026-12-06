package handlers

import (
	"net/http"

	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"

	"github.com/gin-gonic/gin"
)

type AdminHandler struct {
	adminService services.AdminService
	response     *middleware.ResponseHelper
}

func NewAdminHandler(adminService services.AdminService) *AdminHandler {
	return &AdminHandler{
		adminService: adminService,
		response:     middleware.GetResponseHelper(),
	}
}

func (h *AdminHandler) GetOverview(c *gin.Context) {
	overview, err := h.adminService.GetOverview(c.Request.Context())
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}
	h.response.SendSuccess(c, http.StatusOK, overview, models.AuditActionFetchSuccess)
}

func (h *AdminHandler) ListEvents(c *gin.Context) {
	var filter models.AdminEventFilter
	if err := c.ShouldBindQuery(&filter); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	events, err := h.adminService.ListEvents(c.Request.Context(), filter)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}
	h.response.SendSuccess(c, http.StatusOK, events, models.AuditActionFetchSuccess)
}

func (h *AdminHandler) ListEventTicketTypes(c *gin.Context) {
	eventID := c.Param("eventID")
	ticketTypes, err := h.adminService.ListEventTicketTypes(c.Request.Context(), eventID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}
	h.response.SendSuccess(c, http.StatusOK, ticketTypes, models.AuditActionFetchSuccess)
}

func (h *AdminHandler) ListScans(c *gin.Context) {
	var filter models.AdminScanFilter
	if err := c.ShouldBindQuery(&filter); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	scans, err := h.adminService.ListScans(c.Request.Context(), filter)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}
	h.response.SendSuccess(c, http.StatusOK, scans, models.AuditActionFetchSuccess)
}

