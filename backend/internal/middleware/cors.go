package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// CORS returns a handler that sets CORS headers. When origins are provided,
// the request Origin is reflected only if it is in the allowed list.
// When no origins are provided, Allow-Origin is "*" and credentials are not sent.
func CORS(allowedOrigins ...string) gin.HandlerFunc {
	allowedSet := make(map[string]bool, len(allowedOrigins))
	for _, origin := range allowedOrigins {
		trimmed := strings.TrimSuffix(strings.TrimSpace(origin), "/")
		if trimmed != "" {
			allowedSet[trimmed] = true
		}
	}
	useCredentials := len(allowedSet) > 0

	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if useCredentials && origin != "" && allowedSet[strings.TrimSuffix(strings.TrimSpace(origin), "/")] {
			c.Header("Access-Control-Allow-Origin", origin)
		} else if !useCredentials {
			c.Header("Access-Control-Allow-Origin", "*")
		}
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin, X-Correlation-ID, X-Request-ID, X-CSRF-Token")
		c.Header("Access-Control-Expose-Headers", "Content-Length, Content-Type, X-Correlation-ID, X-Request-ID, X-CSRF-Token")
		if useCredentials {
			c.Header("Access-Control-Allow-Credentials", "true")
		}

		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusOK)
			return
		}

		c.Next()
	}
}
