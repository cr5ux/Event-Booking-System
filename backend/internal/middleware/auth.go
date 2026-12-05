package middleware

import (
	"net/http"
	"strings"

	"event-booking/internal/models"
	"event-booking/internal/utils"

	"github.com/gin-gonic/gin"
)

const (
	ContextUserID    = "user_id"
	ContextUserEmail = "user_email"
	ContextRole      = "role"
	ContextOrganizer = "organizer_id"
)

// RequireAuth validates the access-token cookie and the persisted session.
func RequireAuth(tokens *utils.JWTConfig) gin.HandlerFunc {
	return func(c *gin.Context) {
		raw, err := c.Cookie("accessToken")
		if err != nil || strings.TrimSpace(raw) == "" {
			writeError(c, http.StatusUnauthorized, "unauthorized", "Authentication required")
			c.Abort()
			return
		}
		claims, err := tokens.ValidateAccessToken(raw)
		if err != nil || claims.UserID == "" {
			writeError(c, http.StatusUnauthorized, "unauthorized", "Authentication required")
			c.Abort()
			return
		}

		c.Set(ContextUserID, claims.UserID)
		c.Set(ContextUserEmail, claims.Email)
		c.Set(ContextRole, string(claims.Role))
		c.Set(ContextOrganizer, claims.OrganizerID)
		c.Next()
	}
}

func writeError(c *gin.Context, status int, code, message string) {
	c.AbortWithStatusJSON(status, models.ErrorResponse(status, code, message, nil))
}

func RequireRole(allowedRoles ...models.Role) gin.HandlerFunc {
	allowed := make(map[models.Role]struct{}, len(allowedRoles))
	for _, role := range allowedRoles {
		allowed[role] = struct{}{}
	}

	return func(c *gin.Context) {
		var role models.Role
		if rawRole, exists := c.Get(ContextRole); exists {
			switch v := rawRole.(type) {
			case models.Role:
				role = v
			case string:
				role = models.Role(v)
			}
		}

		if _, ok := allowed[role]; !ok {
			writeError(c, http.StatusUnauthorized, "unauthorized", "Forbidden Role")

			c.Abort()
			return
		}

		c.Next()
	}
}
