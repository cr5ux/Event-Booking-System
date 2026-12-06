import type { EventStatus } from './event';
import type { TicketScanStatus } from './ticket';

export interface AdminOverview {
  organizers_count: number;
  users_count: number;
  events_count: number;
  published_events_count: number;
  purchases_count: number;
  confirmed_purchases_count: number;
  total_tickets_sold: number;
  online_tickets_sold: number;
  pos_tickets_sold: number;
  online_revenue: number;
  pos_revenue: number;
  gross_revenue: number;
  payments_count: number;
  pending_payments_count: number;
  verified_revenue: number;
  platform_fee_percent: number;
  platform_fees: number;
  net_revenue: number;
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

