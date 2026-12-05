package handlers

import (
	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type UserHandler struct {
	userService services.UserService
	response    *middleware.ResponseHelper
}

func NewUserHandler(userService services.UserService) *UserHandler {
	return &UserHandler{
		userService: userService,
		response:    middleware.GetResponseHelper(),
	}
}

func (h *UserHandler) RegisterUser(c *gin.Context) {

	var input models.CreateUserInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	if input.Role != models.RoleAttendee {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, "Invalid Role", nil)
		return
	}

	input.OrganizerID = ""

	user, err := h.userService.RegisterUser(c.Request.Context(), &input)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, user, models.AuditActionCreateSuccess)
}

func (h *UserHandler) RegisterStaff(c *gin.Context) {

	var input models.CreateUserInput
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	if strings.TrimSpace(input.OrganizerID) == "" {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, "organizer_id is required for staff", nil)
		return
	}

	user, err := h.userService.RegisterStaff(c.Request.Context(), &input)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionCreateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusCreated, user, models.AuditActionCreateSuccess)
}

func (h *UserHandler) GetUserByID(c *gin.Context) {

	id := c.Param("id")

	user, err := h.userService.GetUserByID(c.Request.Context(), id)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, user, models.AuditActionFetchSuccess)
}

// where the identifier is either an email or a username.
func (h *UserHandler) GetUserByIdentifier(c *gin.Context) {

	identifier := c.Param("identifier")

	user, err := h.userService.GetUserByIdentifier(c.Request.Context(), identifier)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, user, models.AuditActionFetchSuccess)
}

// ListUsers reads filters from the query string:
func (h *UserHandler) ListUsers(c *gin.Context) {

	var filter models.UserFilter
	if err := c.ShouldBindQuery(&filter); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	users, err := h.userService.ListUsers(c.Request.Context(), &filter)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	// Return [] instead of null when there are no results.
	if users == nil {
		users = []*models.User{}
	}

	h.response.SendSuccess(c, http.StatusOK, users, models.AuditActionFetchSuccess)
}

func (h *UserHandler) GetOrganizerMembers(c *gin.Context) {

	organizerID := c.GetString(middleware.ContextOrganizer)

	users, err := h.userService.GetOrganizerMembers(c.Request.Context(), organizerID)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionFetchFailure, err.Error(), nil)
		return
	}

	if users == nil {
		users = []models.User{}
	}

	h.response.SendSuccess(c, http.StatusOK, users, models.AuditActionFetchSuccess)
}
