import type { AdminEventFilter, AdminOverview, AdminScanFilter } from '../types/admin';
import type { Event } from '../types/event';
import type { TicketScan, TicketType } from '../types/ticket';
import { apiRequest } from './api';

export const adminService = {
  async getOverview(): Promise<AdminOverview> {
    const res = await apiRequest<AdminOverview>('/admin/overview', {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('Admin overview data not returned.');
    }
    return res.data;
  },

  async listEvents(filter: AdminEventFilter = {}): Promise<Event[]> {
    const params = new URLSearchParams();
    if (filter.organizer_id) params.set('organizer_id', filter.organizer_id);
    if (filter.status) params.set('status', filter.status);
    if (filter.search) params.set('search', filter.search);
    const query = params.toString();
    const res = await apiRequest<Event[]>(
      query ? `/admin/events?${query}` : '/admin/events',
      { method: 'GET' },
    );
    return res.data ?? [];
  },

  async listEventTicketTypes(eventId: string): Promise<TicketType[]> {
    const encoded = encodeURIComponent(eventId.trim());
    const res = await apiRequest<TicketType[]>(
      `/admin/events/${encoded}/ticket-types`,
      { method: 'GET' },
    );
    return res.data ?? [];
  },

  async listScans(filter: AdminScanFilter = {}): Promise<TicketScan[]> {
    const params = new URLSearchParams();
    if (filter.status) params.set('status', filter.status);
    if (filter.search) params.set('search', filter.search);
    const query = params.toString();
    const res = await apiRequest<TicketScan[]>(
      query ? `/admin/scans?${query}` : '/admin/scans',
      { method: 'GET' },
    );
    return res.data ?? [];
  },
};

