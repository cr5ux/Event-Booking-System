package handlers

import (
	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"
	"net/http"

	"github.com/gin-gonic/gin"
)

type TicketHandler struct {
	ticketService services.TicketService
	response      *middleware.ResponseHelper
}

func NewTicketHandler(ticketService services.TicketService) *TicketHandler {
	return &TicketHandler{
		ticketService: ticketService,
		response:      middleware.GetResponseHelper(),
	}
}

// -----------------------------
// Ticket Types
// -----------------------------

func (h *TicketHandler) CreateTicketType(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("event_id")

	var input models.CreateTicketTypeInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	ticket, err := h.ticketService.CreateTicketType(
		c.Request.Context(), organizerID, eventID, input,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, ticket, models.AuditActionCreateSuccess)
}

func (h *TicketHandler) UpdateTicketType(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)

	var input models.UpdateTicketTypeInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	err := h.ticketService.UpdateTicketType(c.Request.Context(), organizerID, input)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

func (h *TicketHandler) ListTicketTypes(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("event_id")

	tickets, err := h.ticketService.ListTicketTypes(
		c.Request.Context(), organizerID, eventID,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, tickets, models.AuditActionFetchSuccess)
}

func (h *TicketHandler) GetTicketType(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("event_id")
	ticketTypeID := c.Param("ticket_type_id")

	ticket, err := h.ticketService.GetTicketType(c.Request.Context(), organizerID, eventID, ticketTypeID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, ticket, models.AuditActionFetchSuccess)
}

func (h *TicketHandler) DeleteTicketType(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)
	eventID := c.Param("event_id")
	ticketTypeID := c.Param("ticket_type_id")

	err := h.ticketService.DeleteTicketType(
		c.Request.Context(), organizerID, eventID, ticketTypeID,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

// -----------------------------
// Purchases
// -----------------------------

func (h *TicketHandler) CreatePurchase(c *gin.Context) {
	actorID := c.GetString(middleware.ContextUserID)
	actorRole := c.GetString("role")

	var input models.CreateTicketPurchaseInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	// Attendees can only purchase tickets for themselves.
	if models.Role(actorRole) == models.RoleAttendee {
		input.BuyerID = actorID
	}

	purchase, err := h.ticketService.CreatePurchase(
		c.Request.Context(), actorID, actorRole, input,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, purchase, models.AuditActionCreateSuccess)
}

func (h *TicketHandler) GetPurchase(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserID)
	actorRole := c.GetString("role")
	purchaseID := c.Param("purchase_id")

	purchase, err := h.ticketService.GetPurchase(
		c.Request.Context(), purchaseID, userID, actorRole,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, purchase, models.AuditActionFetchSuccess)
}

func (h *TicketHandler) ListPurchases(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserID)
	organizerID := c.GetString(middleware.ContextOrganizer)
	actorRole := c.GetString("role")

	purchases, err := h.ticketService.ListPurchases(
		c.Request.Context(), userID, organizerID, actorRole,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, purchases, models.AuditActionFetchSuccess)
}

func (h *TicketHandler) CancelPurchase(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserID)
	actorRole := c.GetString("role")
	purchaseID := c.Param("purchase_id")

	err := h.ticketService.CancelPurchase(
		c.Request.Context(), purchaseID, userID, actorRole,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}

// -----------------------------
// Payments
// -----------------------------

func (h *TicketHandler) CreatePayment(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserID)
	actorRole := c.GetString("role")

	var input models.CreateTicketPaymentInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	payment, err := h.ticketService.CreatePayment(
		c.Request.Context(), userID, actorRole, input,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, payment, models.AuditActionCreateSuccess)
}

func (h *TicketHandler) GetPayment(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserID)
	actorRole := c.GetString("role")
	paymentID := c.Param("payment_id")

	payment, err := h.ticketService.GetPayment(
		c.Request.Context(), paymentID, userID, actorRole,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, payment, models.AuditActionFetchSuccess)
}

func (h *TicketHandler) ListPayments(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserID)
	organizerID := c.GetString(middleware.ContextOrganizer)
	actorRole := c.GetString("role")

	payments, err := h.ticketService.ListPayments(
		c.Request.Context(), userID, organizerID, actorRole,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, payments, models.AuditActionFetchSuccess)
}

func (h *TicketHandler) VerifyPayment(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)
	verifierID := c.GetString(middleware.ContextUserID)
	actorRole := c.GetString("role")

	var input models.VerifyTicketPaymentInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	payment, err := h.ticketService.VerifyPayment(
		c.Request.Context(), organizerID, verifierID, actorRole, input,
	)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, payment, models.AuditActionUpdateSuccess)
}

func (h *TicketHandler) ListUnverifiedPayments(c *gin.Context) {
	organizerID := c.GetString(middleware.ContextOrganizer)
	actorRole := c.GetString("role")

	payments, err := h.ticketService.ListUnverifiedPayments(c.Request.Context(), organizerID, actorRole)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, payments, models.AuditActionFetchSuccess)
}
