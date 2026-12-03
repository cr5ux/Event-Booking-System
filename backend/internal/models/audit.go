package models

type AuditAction string

const (
	AuditActionRequest       AuditAction = "REQUEST"
	AuditActionFetchSuccess  AuditAction = "FETCH_SUCCESS"
	AuditActionFetchFailure  AuditAction = "FETCH_FAILURE"
	AuditActionCreateSuccess AuditAction = "CREATE_SUCCESS"
	AuditActionCreateFailure AuditAction = "CREATE_FAILURE"
	AuditActionUpdateSuccess AuditAction = "UPDATE_SUCCESS"
	AuditActionUpdateFailure AuditAction = "UPDATE_FAILURE"

	AuditActionNotificationCreated         AuditAction = "NOTIFICATION_CREATED"
	AuditActionNotificationSent            AuditAction = "NOTIFICATION_SENT"
	AuditActionNotificationEmailFailed     AuditAction = "NOTIFICATION_EMAIL_FAILED"
	AuditActionNotificationDeliveryFetched AuditAction = "NOTIFICATION_DELIVERY_FETCHED"
	AuditActionNotificationDeliveryRetried AuditAction = "NOTIFICATION_DELIVERY_RETRIED"

	AuditActionUserRegistered           AuditAction = "USER_REGISTERED"
	AuditActionUserRegistrationFailed   AuditAction = "USER_REGISTRATION_FAILED"
	AuditActionUserSuspended            AuditAction = "USER_SUSPENDED"
	AuditActionUserActivated            AuditAction = "USER_ACTIVATED"
	AuditActionUserDeactivated          AuditAction = "USER_DEACTIVATED"
	AuditActionUserAnonymized           AuditAction = "USER_ANONYMIZED"
	AuditActionEmailVerified            AuditAction = "EMAIL_VERIFIED"
	AuditActionEmailVerificationFailed  AuditAction = "EMAIL_VERIFICATION_FAILED"
	AuditActionVerificationResent       AuditAction = "VERIFICATION_RESENT"
	AuditActionVerificationResendFailed AuditAction = "VERIFICATION_RESEND_FAILED"
	AuditActionLoginSuccess             AuditAction = "LOGIN_SUCCESS"
	AuditActionLoginFailure             AuditAction = "LOGIN_FAILURE"
	AuditActionLoginLocked              AuditAction = "LOGIN_LOCKED"

	AuditActionRefreshReuse               AuditAction = "REFRESH_REUSE"
	AuditActionPasswordResetRequested     AuditAction = "PASSWORD_RESET_REQUESTED"
	AuditActionPasswordResetRequestFailed AuditAction = "PASSWORD_RESET_REQUEST_FAILED"
	AuditActionPasswordResetCompleted     AuditAction = "PASSWORD_RESET_COMPLETED"
	AuditActionPasswordResetFailed        AuditAction = "PASSWORD_RESET_FAILED"
	AuditActionPasswordChanged            AuditAction = "PASSWORD_CHANGED"
	AuditActionPasswordChangeFailed       AuditAction = "PASSWORD_CHANGE_FAILED"

	AuditActionInvalidPayload AuditAction = "INVALID_PAYLOAD"
)
