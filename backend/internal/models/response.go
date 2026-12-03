package models

import "time"

// StandardResponse is the base response envelope for API endpoints.
type StandardResponse struct {
	Success   bool        `json:"success"`
	Status    int         `json:"status"`
	Message   string      `json:"message,omitempty"`
	Data      interface{} `json:"data,omitempty"`
	Error     *ErrorInfo  `json:"error,omitempty"`
	Timestamp time.Time   `json:"timestamp"`
	RequestID string      `json:"request_id,omitempty"`
}

// ErrorInfo provides detailed error information.
type ErrorInfo struct {
	Code    string                 `json:"code"`
	Message string                 `json:"message"`
	Details map[string]interface{} `json:"details,omitempty"`
	Field   string                 `json:"field,omitempty"`
}

// PaginationInfo describes a paginated collection.
type PaginationInfo struct {
	Page         int   `json:"page"`
	PerPage      int   `json:"per_page"`
	Total        int64 `json:"total"`
	TotalPages   int   `json:"total_pages"`
	HasNext      bool  `json:"has_next"`
	HasPrevious  bool  `json:"has_previous"`
	NextPage     *int  `json:"next_page,omitempty"`
	PreviousPage *int  `json:"previous_page,omitempty"`
}

// ValidationError represents a single validation error.
type ValidationError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
	Code    string `json:"code"`
	Value   string `json:"value,omitempty"`
}

// ErrorResponseDTO is a lightweight error shape for simple handlers.
type ErrorResponseDTO struct {
	Error   string `json:"error"`
	Success bool   `json:"success"`
	Code    string `json:"code,omitempty"`
}

func SuccessResponse(status int, data interface{}, message string) *StandardResponse {
	return &StandardResponse{
		Success:   true,
		Status:    status,
		Message:   message,
		Data:      data,
		Timestamp: time.Now().UTC(),
	}
}

func ErrorResponse(status int, code, message string, details map[string]interface{}) *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  status,
		Error: &ErrorInfo{
			Code:    code,
			Message: message,
			Details: details,
		},
		Timestamp: time.Now().UTC(),
	}
}

func ValidationErrorResponse(errors []ValidationError) *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  400,
		Error: &ErrorInfo{
			Code:    "VALIDATION_ERROR",
			Message: "The request contains invalid data",
			Details: map[string]interface{}{"validation_errors": errors},
		},
		Timestamp: time.Now().UTC(),
	}
}

func NotFoundResponse(resource string) *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  404,
		Error: &ErrorInfo{
			Code:    "RESOURCE_NOT_FOUND",
			Message: resource + " not found",
		},
		Timestamp: time.Now().UTC(),
	}
}

func ConflictResponse(message string) *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  409,
		Error: &ErrorInfo{
			Code:    "RESOURCE_CONFLICT",
			Message: message,
		},
		Timestamp: time.Now().UTC(),
	}
}

func InternalErrorResponse() *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  500,
		Error: &ErrorInfo{
			Code:    "INTERNAL_SERVER_ERROR",
			Message: "An internal server error occurred. Please try again later.",
		},
		Timestamp: time.Now().UTC(),
	}
}

func UnauthorizedResponse() *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  401,
		Error: &ErrorInfo{
			Code:    "UNAUTHORIZED",
			Message: "Authentication required",
		},
		Timestamp: time.Now().UTC(),
	}
}

func ForbiddenResponse() *StandardResponse {
	return &StandardResponse{
		Success: false,
		Status:  403,
		Error: &ErrorInfo{
			Code:    "FORBIDDEN",
			Message: "Access denied",
		},
		Timestamp: time.Now().UTC(),
	}
}

func (r *StandardResponse) WithRequestID(requestID string) *StandardResponse {
	r.RequestID = requestID
	return r
}
