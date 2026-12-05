export type Role = 'admin' | 'organizer' | 'attendee' | 'pos' | 'scanner';

export type FilterRole = 'organizer' | 'pos' | 'scanner'

export const ROLES: readonly Role[] = [
  'admin',
  'organizer',
  'attendee',
  'pos',
  'scanner',
] as const;

export const STAFF_ROLES: readonly Extract<Role, 'pos' | 'scanner'>[] = [
  'pos',
  'scanner',
] as const;

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: Role;
  organizer_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  name: string;
  username: string;
  email: string;
  password: string;
  role: Role;
  organizer_id?: string;
}

export interface UserFilter {
  role?: Role | '';
  organizer_id?: string;
  search?: string;
  page?: number;
  per_page?: number;
}
