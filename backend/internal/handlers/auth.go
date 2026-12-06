package handlers

import (
	"event-booking/internal/middleware"
	"event-booking/internal/models"
	"event-booking/internal/services"
	"event-booking/internal/utils"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	authService services.AuthService
	response    *middleware.ResponseHelper
}

func NewAuthHandler(authService services.AuthService) *AuthHandler {
	return &AuthHandler{
		authService: authService,
		response:    middleware.GetResponseHelper(),
	}
}

func (h *AuthHandler) Login(c *gin.Context) {

	identifier := c.Param("identifier")
	password := c.Query("password")

	result, err := h.authService.Login(c.Request.Context(), identifier, password)

	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionLoginFailure, err.Error(), nil)
		return
	}

	secure := c.Request.TLS != nil || strings.EqualFold(c.GetHeader("X-Forwarded-Proto"), "https")
	c.SetCookie(
		"accessToken",
		result.AccessToken,
		int(time.Until(result.AccessExpiresAt).Seconds()),
		"/",
		"",
		secure,
		true,
	)

	c.SetCookie(
		"refreshToken",
		result.RefreshToken,
		int(time.Until(result.RefreshExpiresAt).Seconds()),
		"/api/auth",
		"",
		secure,
		true,
	)
	h.response.SendSuccess(c, http.StatusOK, result.AuthenticatedUserResponse, models.AuditActionLoginSuccess)

}

func (h *AuthHandler) ForgotPassword(c *gin.Context) {

	email := c.Param("email")

	err := h.authService.ForgetPassword(c.Request.Context(), email)
	if err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionPasswordResetRequestFailed, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionPasswordResetCompleted)
}

func (h *AuthHandler) ResetPassword(c *gin.Context) {

	var input models.ResetPasswordDTO
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	if err := h.authService.ResetPassword(c.Request.Context(), input); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionPasswordResetFailed, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionPasswordResetCompleted)
}

func (h *AuthHandler) ChangePassword(c *gin.Context) {

	var input models.ChangePasswordDTO
	if err := c.ShouldBindJSON(&input); err != nil {
		h.response.SendError(c, http.StatusBadRequest, models.AuditActionInvalidPayload, err.Error(), nil)
		return
	}

	value, exists := c.Get(middleware.ContextUserID)
	if !exists {
		h.response.SendError(c, http.StatusUnauthorized, models.AuditActionFetchFailure, "Authentication required", nil)
		return
	}

	userID, ok := value.(string)
	if !ok || userID == "" {
		h.response.SendError(c, http.StatusUnauthorized, models.AuditActionFetchFailure, "Authentication required", nil)
		return
	}

	if err := h.authService.ChangePassword(c.Request.Context(), userID, input); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionPasswordChangeFailed, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionPasswordChanged)
}

func (h *AuthHandler) Logout(c *gin.Context) {
	value, exists := c.Get(middleware.ContextUserID)
	if !exists {
		h.response.SendError(c, http.StatusUnauthorized, models.AuditActionFetchFailure, "Authentication required", nil)
		return
	}

	userID, ok := value.(string)
	if !ok || userID == "" {
		h.response.SendError(c, http.StatusUnauthorized, models.AuditActionFetchFailure, "Authentication required", nil)
		return
	}

	if err := h.authService.Logout(c.Request.Context(), userID); err != nil {
		h.response.SendError(c, utils.DomainStatus(err), models.AuditActionUpdateFailure, err.Error(), nil)
		return
	}

	h.response.SendSuccess(c, http.StatusOK, nil, models.AuditActionUpdateSuccess)
}
