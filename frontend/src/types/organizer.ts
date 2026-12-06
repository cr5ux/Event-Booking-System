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

export interface OrganizerFinancialReport {
  total_events: number;
  published_events: number;
  total_tickets_sold: number;
  online_tickets_sold: number;
  pos_tickets_sold: number;
  online_revenue: number;
  pos_revenue: number;
  gross_revenue: number;
  verified_revenue: number;
  platform_fee_percent: number;
  platform_fees: number;
  net_income: number;
}

