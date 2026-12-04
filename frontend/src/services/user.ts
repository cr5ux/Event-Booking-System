import type { CreateUserInput, User, UserFilter } from '../types/user';
import { apiRequest } from './api';

export const userService = {
  async registerStaff(input: CreateUserInput): Promise<User> {
    const res = await apiRequest<User>('/users/staff', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Staff registration succeeded without user data.');
    }
    return res.data;
  },

  async listUsers(filter: UserFilter = {}): Promise<User[]> {
    const params = new URLSearchParams();
    if (filter.role) params.set('role', filter.role);
    if (filter.organizer_id) params.set('organizer_id', filter.organizer_id);
    if (filter.search) params.set('search', filter.search);
    if (filter.page && filter.page > 0) params.set('page', String(filter.page));
    if (filter.per_page && filter.per_page > 0) {
      params.set('per_page', String(filter.per_page));
    }

    const query = params.toString();
    const path = query ? `/users?${query}` : '/users';
    const res = await apiRequest<User[]>(path, { method: 'GET' });
    return res.data ?? [];
  },

  async getUserById(id: string): Promise<User> {
    const encoded = encodeURIComponent(id.trim());
    const res = await apiRequest<User>(`/users/${encoded}`, { method: 'GET' });
    if (!res.data) {
      throw new Error('User record not returned.');
    }
    return res.data;
  },

  async getUserByIdentifier(identifier: string): Promise<User> {
    const encoded = encodeURIComponent(identifier.trim());
    const res = await apiRequest<User>(`/users/identifier/${encoded}`, {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('User record not returned.');
    }
    return res.data;
  },
};
