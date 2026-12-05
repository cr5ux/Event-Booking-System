import type { User } from './user';

export interface Organizer {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  users?: User[];
}

export interface CreateOrganizerInput {
  company_name: string;
  name: string;
  username: string;
  email: string;
  password: string;
  description: string;
}

export interface UpdateOrganizerInput {
  name: string;
  description: string;
}

