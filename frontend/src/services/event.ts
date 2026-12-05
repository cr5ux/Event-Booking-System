import type { EditEventInput, Event } from '../types/event';
import { apiRequest } from './api';

export const eventService = {
  async listEvents(): Promise<Event[]> {
    const res = await apiRequest<Event[]>('/events', { method: 'GET' });
    return res.data ?? [];
  },

  async getEventById(id: string): Promise<Event> {
    const encoded = encodeURIComponent(id.trim());
    const res = await apiRequest<Event>(`/events/${encoded}`, {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('Event record not returned.');
    }
    return res.data;
  },

  async createEvent(input: EditEventInput): Promise<Event> {
    const res = await apiRequest<Event>('/events', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Event creation succeeded without event data.');
    }
    return res.data;
  },

  async updateEvent(id: string, input: EditEventInput): Promise<void> {
    const encoded = encodeURIComponent(id.trim());
    await apiRequest<null>(`/events/${encoded}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  async publishEvent(id: string): Promise<void> {
    const encoded = encodeURIComponent(id.trim());
    await apiRequest<null>(`/events/${encoded}/publish`, {
      method: 'PUT',
    });
  },

  async cancelEvent(id: string): Promise<void> {
    const encoded = encodeURIComponent(id.trim());
    await apiRequest<null>(`/events/${encoded}/cancel`, {
      method: 'PUT',
    });
  },

  async completeEvent(id: string): Promise<void> {
    const encoded = encodeURIComponent(id.trim());
    await apiRequest<null>(`/events/${encoded}/complete`, {
      method: 'PUT',
    });
  },

  async assignEventStaff(eventId: string, userId: string): Promise<void> {
    const encodedEventId = encodeURIComponent(eventId.trim());
    const encodedUserId = encodeURIComponent(userId.trim());
    await apiRequest<null>(`/events/${encodedEventId}/staff/${encodedUserId}`, {
      method: 'PUT',
    });
  },
};

