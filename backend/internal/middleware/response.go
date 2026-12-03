package middleware

import (
	"time"

	"event-booking/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
)

// RequestID middleware adds a unique request ID to each request.
func RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		requestID := uuid.New().String()
		c.Set("request_id", requestID)
		c.Header("X-Request-ID", requestID)
		c.Next()
	}
}

// ResponseHelper provides helper methods for sending standardized responses.
type ResponseHelper struct {
}

// GetResponseHelper returns a new response helper instance.
func GetResponseHelper() *ResponseHelper {
	return &ResponseHelper{}
}

// SendSuccess sends a success response with data
func (rh *ResponseHelper) SendSuccess(c *gin.Context, statusCode int, data interface{}, action models.AuditAction) {

	response := models.SuccessResponse(statusCode, data, string(action))
	rh.addRequestID(c, response)
	c.JSON(statusCode, response)
}

// SendError sends an error response.
func (rh *ResponseHelper) SendError(c *gin.Context, statusCode int, code models.AuditAction, message string, details map[string]interface{}) {
	response := models.ErrorResponse(statusCode, string(code), message, details)
	rh.addRequestID(c, response)
	c.JSON(statusCode, response)
}

// SendValidationError sends a validation error response.
func (rh *ResponseHelper) SendValidationError(c *gin.Context, errors []models.ValidationError) {
	response := models.ValidationErrorResponse(errors)
	rh.addRequestID(c, response)
	c.JSON(400, response)
}

// SendNotFound sends a not found error response.
func (rh *ResponseHelper) SendNotFound(c *gin.Context, resource string) {
	response := models.NotFoundResponse(resource)
	rh.addRequestID(c, response)
	c.JSON(404, response)
}

// SendConflict sends a conflict error response.
func (rh *ResponseHelper) SendConflict(c *gin.Context, message string) {
	response := models.ConflictResponse(message)
	rh.addRequestID(c, response)
	c.JSON(409, response)
}

// SendInternalError sends an internal server error response.
func (rh *ResponseHelper) SendInternalError(c *gin.Context) {

	response := models.InternalErrorResponse()
	rh.addRequestID(c, response)
	c.JSON(500, response)
}

// SendUnauthorized sends an unauthorized error response.
func (rh *ResponseHelper) SendUnauthorized(c *gin.Context) {
	response := models.UnauthorizedResponse()
	rh.addRequestID(c, response)
	c.JSON(401, response)
}

// SendForbidden sends a forbidden error response.
func (rh *ResponseHelper) SendForbidden(c *gin.Context) {
	response := models.ForbiddenResponse()
	rh.addRequestID(c, response)
	c.JSON(403, response)
}

func (rh *ResponseHelper) addRequestID(c *gin.Context, response *models.StandardResponse) {
	if requestID, exists := c.Get("request_id"); exists {
		if id, ok := requestID.(string); ok {
			response.RequestID = id
		}
	}
}

// RespondWithError sends a lightweight error response.
func RespondWithError(c *gin.Context, statusCode int, message string, code string) {
	c.JSON(statusCode, models.ErrorResponseDTO{
		Error:   message,
		Success: false,
		Code:    code,
	})
}

// RespondWithSuccess sends a lightweight success response.
func RespondWithSuccess(c *gin.Context, statusCode int, message string, data interface{}) {
	response := gin.H{
		"success": true,
		"message": message,
	}
	if data != nil {
		response["data"] = data
	}
	c.JSON(statusCode, response)
}

// SetupGlobalValidators registers custom validators globally for Gin's binding.
// Add project-specific validators here.
func SetupGlobalValidators() {
	if _, ok := binding.Validator.Engine().(*validator.Validate); ok {
		// Example:
		// v.RegisterValidation("username_format", func(fl validator.FieldLevel) bool { ... })
		_ = time.Now
	}
}

// ValidateStruct validates a struct using go-playground/validator.
func ValidateStruct(s interface{}) error {
	validate := validator.New()
	return validate.Struct(s)
}
