import type {
  CreateOrganizerInput,
  Organizer,
  OrganizerFinancialReport,
  UpdateOrganizerInput,
} from '../types/organizer';
import type { CreateUserInput, User } from '../types/user';
import { apiRequest } from './api';

export const organizerService = {
  async registerOrganizer(input: CreateOrganizerInput): Promise<Organizer> {
    const res = await apiRequest<Organizer>('/auth/organizer/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Organizer registration succeeded without organizer data.');
    }
    return res.data;
  },

  async listOrganizers(): Promise<Organizer[]> {
    const res = await apiRequest<Organizer[]>('/organizer', { method: 'GET' });
    return res.data ?? [];
  },

  async getOrganizer(id: string): Promise<Organizer> {
    const encoded = encodeURIComponent(id.trim());
    const res = await apiRequest<Organizer>(`/organizer/${encoded}`, {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('Organizer record not returned.');
    }
    return res.data;
  },

  async updateOrganizer(input: UpdateOrganizerInput): Promise<void> {
    await apiRequest<null>('/organizer', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  async getOrganizerMembers(): Promise<User[]> {
    const res = await apiRequest<User[]>('/organizer/members', {
      method: 'GET',
    });
    return res.data ?? [];
  },

  async getFinancialReport(): Promise<OrganizerFinancialReport> {
    const res = await apiRequest<OrganizerFinancialReport>('/organizer/financial-report', {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('Organizer financial report not returned.');
    }
    return res.data;
  },

  async registerOrganizerStaff(input: CreateUserInput): Promise<User> {
    const res = await apiRequest<User>('/organizer/register/staff', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Staff registration succeeded without user data.');
    }
    return res.data;
  },
};

