package handlers

import (
	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"
	"net/http"

	"github.com/gin-gonic/gin"
)

type OrganizerHandler struct {
	organizerService services.OrganizerService
	response         *middleware.ResponseHelper
}

func NewOrganizerHandler(organizerService services.OrganizerService) *OrganizerHandler {
	return &OrganizerHandler{
		organizerService: organizerService,
		response:         middleware.GetResponseHelper(),
	}
}

func (h *OrganizerHandler) CreateOrganizer(c *gin.Context) {
	var input models.CreateOrganizerInput

	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	organizer, err := h.organizerService.CreateOrganizer(c.Request.Context(), input)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, organizer, models.AuditActionCreateSuccess)
}

func (h *OrganizerHandler) UpdateOrganizer(c *gin.Context) {

	actorID := c.GetString(middleware.ContextUserID)
	organizerID := c.GetString(middleware.ContextOrganizer)

	var input models.UpdateOrganizerInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	err := h.organizerService.UpdateOrganizer(c.Request.Context(), organizerID, input, actorID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

func (h *OrganizerHandler) ListOrganizers(c *gin.Context) {
	organizers, err := h.organizerService.ListOrganizers(c.Request.Context())
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}
	h.response.SendSuccess(c, http.StatusOK, organizers, models.AuditActionFetchSuccess)
}

func (h *OrganizerHandler) GetOrganizer(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)

	organizer, err := h.organizerService.GetOrganizer(c.Request.Context(), organizerID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, organizer, models.AuditActionFetchSuccess)
}

func (h *OrganizerHandler) GetFinancialReport(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)

	report, err := h.organizerService.GetFinancialReport(c.Request.Context(), organizerID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, report, models.AuditActionFetchSuccess)
}
