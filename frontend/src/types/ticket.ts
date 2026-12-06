export type TicketPurchaseChannel = 'online' | 'pos';
export type TicketPaymentStatus = 'pending' | 'verified' | 'rejected';
export type TicketStatus = 'reserved' | 'confirmed' | 'cancelled';
export type TicketPaymentMethod = 'CBE' | 'Cash';

export type TicketScanStatus =
  | 'VALID'
  | 'INVALID'
  | 'ALREADY_USED'
  | 'CANCELLED'
  | 'EVENT_INVALID'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_REJECTED';

export interface TicketType {
  id: string;
  event_id: string;
  name: string;
  price: number;
  quantity: number;
  sold_quantity: number;
  description: string;
  sale_start?: string | null;
  sale_end?: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateTicketTypeInput {
  event_id: string;
  name: string;
  price: number;
  quantity: number;
  description: string;
  sale_start?: string | null;
  sale_end?: string | null;
  active?: boolean;
}

export interface UpdateTicketTypeInput {
  event_id: string;
  ticket_type_id: string;
  name?: string;
  price?: number;
  quantity?: number;
  description?: string;
  sale_start?: string | null;
  sale_end?: string | null;
  active?: boolean;
}

export interface TicketPurchase {
  id: string;
  ticket_code: string;
  ticket_type_id: string;
  event_id: string;
  buyer_id: string;
  sold_by_id?: string | null;
  channel: TicketPurchaseChannel;
  quantity: number;
  unit_price: number;
  total_amount: number;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateTicketPurchaseInput {
  event_id: string;
  ticket_type_id: string;
  quantity: number;
  buyer_id?: string;
  payment_type: string;
  payment_reference?: string;
}

export interface TicketPayment {
  id: string;
  purchase_id: string;
  payment_method: TicketPaymentMethod | string;
  transaction_id?: string;
  amount: number;
  status: TicketPaymentStatus;
  verification_note: string;
  verified_by_id?: string | null;
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateTicketPaymentInput {
  purchase_id: string;
  payment_method: string;
  reference?: string;
  amount: number;
}

export interface VerifyTicketPaymentInput {
  payment_id: string;
  note?: string;
}

export interface TicketScan {
  id: string;
  ticket_code: string;
  purchase_id?: string | null;
  event_id?: string | null;
  scanner_id: string;
  status: TicketScanStatus;
  scanned_at: string;
}

export interface ScanTicketInput {
  ticket_code: string;
}

export interface AttendanceRecord {
  scan_id: string;
  ticket_code: string;
  purchase_id: string;
  event_id: string;
  event_title: string;
  buyer_id: string;
  buyer_name: string;
  buyer_email: string;
  quantity: number;
  channel: TicketPurchaseChannel;
  scanner_id: string;
  scanner_name: string;
  scanned_at: string;
}

export interface EventAttendanceSummary {
  event_id: string;
  event_title: string;
  venue: string;
  valid_scans: number;
  checked_in_tickets: number;
}

export interface AttendanceSummary {
  total_valid_scans: number;
  checked_in_tickets: number;
  by_event: EventAttendanceSummary[];
  records: AttendanceRecord[];
}

