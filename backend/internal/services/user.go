package services

import (
	"context"
	"errors"
	"strings"
	"time"

	"event-booking/internal/models"
	"event-booking/internal/utils"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// interface UserService defines the methods for user services.
type UserService interface {
	RegisterUser(context context.Context, input *models.CreateUserInput) (*models.User, error)
	RegisterStaff(context context.Context, input *models.CreateUserInput) (*models.User, error)
	GetUserByID(context context.Context, id string) (*models.User, error)
	GetUserByIdentifier(context context.Context, identifier string) (*models.User, error)
	GetOrganizerMembers(context context.Context, organizerID string) ([]models.User, error)
	ListUsers(context context.Context, filter *models.UserFilter) ([]*models.User, error)
}

// struct userService implements the UserService interface.
type userService struct {
	db *gorm.DB
}

// constructor NewUserService creates a new instance of userService and returns it as a UserService interface.
func NewUserService(db *gorm.DB) UserService {
	return &userService{db: db}
}

// Register User
func (s *userService) RegisterUser(context context.Context, input *models.CreateUserInput) (*models.User, error) {

	if input.Role != models.RoleOrganizer && input.Role != models.RoleAttendee {
		return nil, models.ErrInvalidRole
	}

	return s.register(context, input)
}

// Register Staff
func (s *userService) RegisterStaff(context context.Context, input *models.CreateUserInput) (*models.User, error) {

	if input.Role != models.RolePOS && input.Role != models.RoleScanner {
		return nil, models.ErrInvalidRole
	}
	return s.register(context, input)
}

func (s *userService) register(context context.Context, input *models.CreateUserInput) (*models.User, error) {

	email, err := utils.NormalizeEmail(input.Email)
	if err != nil {
		return nil, err
	}

	username, err := utils.NormalizeUsername(input.UserName)
	if err != nil {
		return nil, err
	}

	if err := utils.ValidatePasswordPolicy(input.Password, 12); err != nil {
		return nil, err
	}

	if !input.Role.IsValid() {
		return nil, models.ErrInvalidRole
	}
	passwordHash, err := utils.HashPassword(input.Password)
	if err != nil {
		return nil, err
	}

	var existing models.User
	err = s.db.WithContext(context).Where("email = ? OR user_name = ?", email, username).First(&existing).Error
	if err == nil {
		return nil, gorm.ErrDuplicatedKey
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	user := &models.User{
		ID:          uuid.NewString(),
		Name:        input.Name,
		UserName:    username,
		Email:       email,
		Role:        input.Role,
		OrganizerID: input.OrganizerID,
	}

	now := time.Now()
	err = s.db.WithContext(context).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(user).Error; err != nil {
			return err
		}

		credentials := &models.Credentials{
			UserID:       user.ID,
			PasswordHash: passwordHash,
			CreatedAt:    now,
			UpdatedAt:    now,
		}

		return tx.Create(credentials).Error
	})
	if err != nil {
		return nil, err
	}

	return user, nil
}

// GetUserByID method takes a user ID and retrieves the corresponding user from the database. It returns the user and an error if the process fails.
func (s *userService) GetUserByID(context context.Context, id string) (*models.User, error) {
	var user models.User
	if err := s.db.WithContext(context).Where("id = ?", id).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

// GetUserByIdentifier method takes a unique identifier (like email or username) and retrieves the corresponding user from the database. It returns the user and an error if the process fails.
func (s *userService) GetUserByIdentifier(context context.Context, identifier string) (*models.User, error) {
	identifier = strings.TrimSpace(strings.ToLower(identifier))
	if identifier == "" {
		return nil, gorm.ErrRecordNotFound
	}

	var user models.User
	query := s.db.WithContext(context)

	if strings.Contains(identifier, "@") {
		email, err := utils.NormalizeEmail(identifier)
		if err != nil {
			return nil, err
		}
		query = query.Where("email = ?", email)
	} else {
		username, err := utils.NormalizeUsername(identifier)
		if err != nil {
			return nil, err
		}
		query = query.Where("user_name = ?", username)
	}

	if err := query.First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (s *userService) GetOrganizerMembers(context context.Context, organizerID string) ([]models.User, error) {
	var user []models.User
	if err := s.db.WithContext(context).Where("organizer_id = ?", organizerID).Find(&user).Error; err != nil {
		return nil, err
	}
	return user, nil
}

// likeEscaper stops user input like "50%" or "a_b" from acting as LIKE wildcards.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// ListUsers method retrieves a list of users from the database based on the provided filter criteria like (role, organizer, search). It returns the list of users and an error if the process fails.
func (s *userService) ListUsers(context context.Context, filter *models.UserFilter) ([]*models.User, error) {
	query := s.db.WithContext(context).Model(&models.User{})

	page := 1
	perPage := 20

	if filter != nil {
		if role := strings.ToLower(strings.TrimSpace(filter.Role)); role != "" {
			query = query.Where("role = ?", role)
		}

		if filter.OrganizerID != nil {
			query = query.Where("organizer_id = ?", *filter.OrganizerID)
		}

		if search := strings.TrimSpace(filter.Search); search != "" {
			pattern := "%" + likeEscaper.Replace(search) + "%"
			query = query.Where("(name ILIKE ? OR user_name ILIKE ? OR email ILIKE ?)", pattern, pattern, pattern)
		}

		if filter.Page > 1 {
			page = filter.Page
		}
		if filter.PerPage >= 1 {
			perPage = filter.PerPage
		}
	}

	if perPage > 100 {
		perPage = 100
	}

	users := make([]*models.User, 0)
	err := query.Order("created_at DESC, id DESC").Offset((page - 1) * perPage).Limit(perPage).Find(&users).Error
	if err != nil {
		return nil, err
	}

	return users, nil
}
