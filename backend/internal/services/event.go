package services

import (
	"context"
	"strings"
	"time"

	"event-booking/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type EventService interface {
	CreateEvent(ctx context.Context, organizerID string, input models.EditEvent) (models.Event, error)
	PublishEvent(ctx context.Context, organizerID string, eventID string) error
	CancelEvent(ctx context.Context, organizerID string, eventID string) error
	CompleteEvent(ctx context.Context, organizerID string, eventID string) error
	ListEventsByOrganizer(ctx context.Context, organizerID string) ([]models.Event, error)
	ListPublishedEvents(ctx context.Context) ([]models.Event, error)
	GetEventByID(ctx context.Context, organizerID string, eventID string) (models.Event, error)
	AssignEventStaff(ctx context.Context, organizerID string, eventID string, userID string) error
	UpdateEvent(ctx context.Context, organizerID string, eventID string, input models.EditEvent) error
}

type eventService struct {
	db          *gorm.DB
	userService UserService
}

func NewEventService(db *gorm.DB, userService UserService) EventService {
	return &eventService{db: db, userService: userService}
}

// Create an event with draft status.
func (s *eventService) CreateEvent(ctx context.Context, organizerID string, input models.EditEvent) (models.Event, error) {

	if err := validateEventTimes(input.StartTime, input.EndTime); err != nil {
		return models.Event{}, err
	}

	now := time.Now()
	event := models.Event{
		ID:          uuid.NewString(),
		OrganizerID: organizerID,
		Title:       strings.TrimSpace(input.Title),
		Description: strings.TrimSpace(input.Description),
		Venue:       strings.TrimSpace(input.Venue),
		Staff:       input.Staff,
		StartTime:   input.StartTime,
		EndTime:     input.EndTime,
		ImageURL:    input.ImageURL,
		Status:      models.EventDraft,
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	if err := s.validateStaff(ctx, organizerID, event.Staff); err != nil {
		return models.Event{}, err
	}

	if err := s.db.WithContext(ctx).Create(&event).Error; err != nil {
		return models.Event{}, err
	}

	return event, nil
}

// Publish a draft event.
func (s *eventService) PublishEvent(ctx context.Context, organizerID string, eventID string) error {
	event, err := s.GetEventByID(ctx, organizerID, eventID)
	if err != nil {
		return err
	}
	if event.Status != models.EventDraft {
		return models.ErrInvalidStatus
	}

	return s.updateStatus(ctx, &event, models.EventPublished)
}

// Cancel a draft or published event.
func (s *eventService) CancelEvent(ctx context.Context, organizerID string, eventID string) error {
	event, err := s.GetEventByID(ctx, organizerID, eventID)
	if err != nil {
		return err
	}
	if event.Status == models.EventCancelled || event.Status == models.EventCompleted {
		return models.ErrCannotBeCancelled
	}

	return s.updateStatus(ctx, &event, models.EventCancelled)
}

// Complete a published event.
func (s *eventService) CompleteEvent(ctx context.Context, organizerID string, eventID string) error {
	event, err := s.GetEventByID(ctx, organizerID, eventID)
	if err != nil {
		return err
	}
	if event.Status != models.EventPublished {
		return models.ErrCannotBeCompeleted
	}

	return s.updateStatus(ctx, &event, models.EventCompleted)
}

// List events belonging to an organizer.
func (s *eventService) ListEventsByOrganizer(ctx context.Context, organizerID string) ([]models.Event, error) {
	var events []models.Event
	err := s.db.WithContext(ctx).Where("organizer_id = ?", organizerID).Order("created_at DESC").Find(&events).Error
	if err != nil {
		return nil, err
	}
	if events == nil {
		events = []models.Event{}
	}
	return events, nil
}

// List all published events for attendees.
func (s *eventService) ListPublishedEvents(ctx context.Context) ([]models.Event, error) {
	var events []models.Event
	err := s.db.WithContext(ctx).Where("status = ? AND start_time > ?", models.EventPublished, time.Now()).Order("start_time ASC").Find(&events).Error
	if err != nil {
		return nil, err
	}
	if events == nil {
		events = []models.Event{}
	}
	return events, nil
}

// Get an event by ID and organizer ID.
func (s *eventService) GetEventByID(ctx context.Context, organizerID string, eventID string) (models.Event, error) {
	var event models.Event
	err := s.db.WithContext(ctx).Where("id = ? AND organizer_id = ?", eventID, organizerID).First(&event).Error
	if err != nil {
		return models.Event{}, err
	}
	return event, nil
}

// Assign staff to an event.
func (s *eventService) AssignEventStaff(ctx context.Context, organizerID string, eventID string, userID string) error {
	event, err := s.GetEventByID(ctx, organizerID, eventID)
	if err != nil {
		return err
	}

	if err := s.validateStaff(ctx, organizerID, []string{userID}); err != nil {
		return err
	}

	IDs := append(event.Staff, userID)
	event.Staff = uniqueStrings(IDs)
	event.UpdatedAt = time.Now()

	return s.db.WithContext(ctx).Save(&event).Error
}

// Update event details.
func (s *eventService) UpdateEvent(ctx context.Context, organizerID string, eventID string, input models.EditEvent) error {
	event, err := s.GetEventByID(ctx, organizerID, eventID)
	if err != nil {
		return err
	}
	if err := validateEventTimes(input.StartTime, input.EndTime); err != nil {
		return err
	}
	if err := s.validateStaff(ctx, organizerID, input.Staff); err != nil {
		return err
	}

	event.Title = strings.TrimSpace(input.Title)
	event.Description = strings.TrimSpace(input.Description)
	event.Venue = strings.TrimSpace(input.Venue)
	event.StartTime = input.StartTime
	event.EndTime = input.EndTime
	event.ImageURL = input.ImageURL
	event.Staff = uniqueStrings(input.Staff)
	event.UpdatedAt = time.Now()

	return s.db.WithContext(ctx).Save(&event).Error
}

// Update an event's status.
func (s *eventService) updateStatus(ctx context.Context, event *models.Event, status models.EventStatus) error {
	return s.db.WithContext(ctx).Model(event).Updates(map[string]interface{}{"status": status, "updated_at": time.Now()}).Error
}

// Ensure assigned users are staff members of the same organizer.
func (s *eventService) validateStaff(ctx context.Context, organizerID string, userIDs []string) error {

	for _, ID := range userIDs {
		user, err := s.userService.GetUserByID(ctx, ID)
		if err != nil {
			return err
		}
		if user.OrganizerID != organizerID {
			return models.ErrForbidden
		}
	}
	return nil
}

func validateEventTimes(startTime time.Time, endTime time.Time) error {
	if startTime.IsZero() || endTime.IsZero() {
		return models.ErrInvalidDate
	}
	if !endTime.After(startTime) {
		return models.ErrInvalidDate
	}
	return nil
}

func uniqueStrings(values []string) []string {
	seen := make(map[string]bool)
	result := make([]string, 0, len(values))
	for _, value := range values {
		value = strings.TrimSpace(value)
		if value != "" && !seen[value] {
			seen[value] = true
			result = append(result, value)
		}
	}
	return result
}
