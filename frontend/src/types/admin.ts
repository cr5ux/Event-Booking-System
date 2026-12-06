import type { EventStatus } from './event';
import type { TicketScanStatus } from './ticket';

export interface AdminOverview {
  organizers_count: number;
  users_count: number;
  events_count: number;
  published_events_count: number;
  purchases_count: number;
  confirmed_purchases_count: number;
  payments_count: number;
  pending_payments_count: number;
  verified_revenue: number;
  scans_count: number;
}

export interface AdminEventFilter {
  organizer_id?: string;
  status?: EventStatus | '';
  search?: string;
}

export interface AdminScanFilter {
  status?: TicketScanStatus | '';
  search?: string;
}

