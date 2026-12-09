package handlers

import (
	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"
	"net/http"

	"github.com/gin-gonic/gin"
)

type EventHandler struct {
	eventService services.EventService
	response     *middleware.ResponseHelper
}

func NewEventHandler(eventService services.EventService) *EventHandler {
	return &EventHandler{
		eventService: eventService,
		response:     middleware.GetResponseHelper(),
	}
}

func (h *EventHandler) CreateEvent(c *gin.Context) {
	var input models.EditEvent
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	organizerID := c.GetString(middleware.ContextOrganizer)

	event, err := h.eventService.CreateEvent(c.Request.Context(), organizerID, input)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, event, models.AuditActionCreateSuccess)
}

func (h *EventHandler) PublishEvent(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("id")

	if err := h.eventService.PublishEvent(c.Request.Context(), organizerID, eventID); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

func (h *EventHandler) CancelEvent(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("id")

	if err := h.eventService.CancelEvent(c.Request.Context(), organizerID, eventID); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

func (h *EventHandler) CompleteEvent(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("id")

	if err := h.eventService.CompleteEvent(c.Request.Context(), organizerID, eventID); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

func (h *EventHandler) ListEventsByOrganizer(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	actorRole := c.GetString(middleware.ContextRole)

	var (
		events []models.Event
		err    error
	)

	if models.Role(actorRole) == models.RoleAttendee || models.Role(actorRole) == models.RolePOS {
		events, err = h.eventService.ListPublishedEvents(c.Request.Context())
	} else {
		events, err = h.eventService.ListEventsByOrganizer(c.Request.Context(), organizerID)
	}
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	if events == nil {
		events = []models.Event{}
	}

	h.response.SendSuccess(c, http.StatusOK, events, models.AuditActionFetchSuccess)
}

func (h *EventHandler) GetEventByID(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("id")

	event, err := h.eventService.GetEventByID(c.Request.Context(), organizerID, eventID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, event, models.AuditActionFetchSuccess)
}

func (h *EventHandler) AssignEventStaff(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("id")
	userID := c.Param("userID")

	if err := h.eventService.AssignEventStaff(c.Request.Context(), organizerID, eventID, userID); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

func (h *EventHandler) UpdateEvent(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("id")

	var input models.EditEvent
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	if err := h.eventService.UpdateEvent(c.Request.Context(), organizerID, eventID, input); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}
