package models

import (
	"time"
)

type EventStatus string

const (
	EventDraft     EventStatus = "draft"
	EventPublished EventStatus = "published"
	EventCancelled EventStatus = "cancelled"
	EventCompleted EventStatus = "completed"
)

type Event struct {
	ID          string      `json:"id" gorm:"type:uuid;primaryKey"`
	OrganizerID string      `json:"organizer_id" gorm:"type:uuid;not null;index"`
	Title       string      `json:"title" gorm:"type:varchar(255);not null"`
	Description string      `json:"description" gorm:"type:text"`
	Venue       string      `json:"venue" gorm:"type:varchar(255);not null"`
	Staff       []string    `json:"staff" gorm:"type:jsonb;serializer:json;not null"`
	StartTime   time.Time   `json:"start_time" gorm:"not null"`
	EndTime     time.Time   `json:"end_time" gorm:"not null"`
	ImageURL    *string     `json:"image_url,omitempty" gorm:"type:text"`
	Status      EventStatus `json:"status" gorm:"type:varchar(50);not null;default:draft"`
	CreatedAt   time.Time   `json:"created_at" gorm:"not null;autoCreateTime"`
	UpdatedAt   time.Time   `json:"updated_at" gorm:"not null;autoUpdateTime"`
}

type EditEvent struct {
	Title       string    `json:"title" binding:"required"`
	Description string    `json:"description" binding:"required"`
	Venue       string    `json:"venue" binding:"required"`
	StartTime   time.Time `json:"start_time" binding:"required"`
	EndTime     time.Time `json:"end_time" binding:"required"`
	ImageURL    *string   `json:"image_url,omitempty"`
	Staff       []string  `json:"staff"`
}
