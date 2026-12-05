package services

import (
	"context"
	"strings"
	"time"

	"event-booking/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type OrganizerService interface {
	CreateOrganizer(
		ctx context.Context,
		input models.CreateOrganizerInput,
	) (models.Organizer, error)

	UpdateOrganizer(
		ctx context.Context,
		organizerID string,
		input models.UpdateOrganizerInput,
		actorID string,
	) error

	ListOrganizers(
		ctx context.Context,
	) ([]models.Organizer, error)

	GetOrganizer(
		ctx context.Context,
		organizerID string,
	) (models.Organizer, error)
}

type organizerService struct {
	db          *gorm.DB
	userService UserService
}

func NewOrganizerService(db *gorm.DB, userService UserService) OrganizerService {
	return &organizerService{
		db:          db,
		userService: userService,
	}
}

// Create Organizer and register its owner.
func (s *organizerService) CreateOrganizer(ctx context.Context, input models.CreateOrganizerInput) (models.Organizer, error) {

	now := time.Now()
	organizer := models.Organizer{
		ID:          uuid.NewString(),
		Name:        strings.TrimSpace(input.CompanyName),
		Description: strings.TrimSpace(input.Description),
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	userInput := models.CreateUserInput{
		Name:        input.Name,
		UserName:    input.UserName,
		Email:       input.Email,
		Password:    input.Password,
		Role:        models.RoleOrganizer,
		OrganizerID: organizer.ID,
	}

	if err := s.db.WithContext(ctx).Create(&organizer).Error; err != nil {
		return models.Organizer{}, err
	}
	_, err := s.userService.RegisterUser(ctx, &userInput)
	if err != nil {
		return models.Organizer{}, err
	}

	return organizer, nil
}

// Update Organizer.
func (s *organizerService) UpdateOrganizer(ctx context.Context, organizerID string, input models.UpdateOrganizerInput, actorID string) error {

	organizer, err := s.GetOrganizer(ctx, organizerID)
	if err != nil {
		return err
	}

	users, err := s.userService.ListUsers(ctx, &models.UserFilter{Role: string(models.RoleOrganizer), OrganizerID: &organizerID})
	if err != nil {
		return err
	}

	if len(users) == 0 {
		return models.ErrForbidden
	}

	if len(users) != 0 && users[0].ID != actorID {
		return models.ErrForbidden
	}

	now := time.Now()
	organizer.Name = input.Name
	organizer.Description = input.Description
	organizer.UpdatedAt = now

	err = s.db.WithContext(ctx).Save(&organizer).Error
	if err != nil {
		return err
	}

	return nil
}

// List Organizers.
func (s *organizerService) ListOrganizers(ctx context.Context) ([]models.Organizer, error) {

	var organizers []models.Organizer

	err := s.db.WithContext(ctx).Order("created_at DESC").Find(&organizers).Error

	if err != nil {
		return nil, err
	}

	return organizers, nil
}

// Get Organizer by ID.
func (s *organizerService) GetOrganizer(ctx context.Context, organizerID string) (models.Organizer, error) {

	var organizer models.Organizer

	err := s.db.WithContext(ctx).Where("id = ?", organizerID).First(&organizer).Error

	if err != nil {
		return models.Organizer{}, err
	}

	return organizer, nil
}
