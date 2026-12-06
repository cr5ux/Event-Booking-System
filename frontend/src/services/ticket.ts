import type {
  AttendanceSummary,
  CreateTicketPaymentInput,
  CreateTicketPurchaseInput,
  CreateTicketTypeInput,
  ScanTicketInput,
  TicketPayment,
  TicketPurchase,
  TicketScan,
  TicketType,
  UpdateTicketTypeInput,
  VerifyTicketPaymentInput,
} from '../types/ticket';
import { apiRequest } from './api';

export const ticketService = {
  // Ticket Types (organizer / POS list)
  async listTicketTypes(eventId: string): Promise<TicketType[]> {
    const encoded = encodeURIComponent(eventId.trim());
    const res = await apiRequest<TicketType[]>(
      `/ticket-types/list/${encoded}`,
      { method: 'GET' },
    );
    return res.data ?? [];
  },

  async getTicketType(eventId: string, ticketTypeId: string): Promise<TicketType> {
    const eId = encodeURIComponent(eventId.trim());
    const tId = encodeURIComponent(ticketTypeId.trim());
    const res = await apiRequest<TicketType>(
      `/ticket-types/${tId}/${eId}`,
      { method: 'GET' },
    );
    if (!res.data) {
      throw new Error('Ticket type record not returned.');
    }
    return res.data;
  },

  async createTicketType(
    _eventId: string,
    input: CreateTicketTypeInput,
  ): Promise<TicketType> {
    const res = await apiRequest<TicketType>('/ticket-types', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Ticket type creation succeeded without data.');
    }
    return res.data;
  },

  async updateTicketType(
    _eventId: string,
    input: UpdateTicketTypeInput,
  ): Promise<void> {
    await apiRequest<null>('/ticket-types', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  async deleteTicketType(eventId: string, ticketTypeId: string): Promise<void> {
    const eId = encodeURIComponent(eventId.trim());
    const tId = encodeURIComponent(ticketTypeId.trim());
    await apiRequest<null>(`/ticket-types/${tId}/${eId}`, {
      method: 'DELETE',
    });
  },

  // Purchases
  async createPurchase(
    input: CreateTicketPurchaseInput,
  ): Promise<TicketPurchase> {
    const res = await apiRequest<TicketPurchase>('/ticket-purchases/events', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Ticket purchase succeeded without purchase data.');
    }
    return res.data;
  },

  async listPurchases(): Promise<TicketPurchase[]> {
    const res = await apiRequest<TicketPurchase[]>('/ticket-purchases', {
      method: 'GET',
    });
    return res.data ?? [];
  },

  async getPurchase(purchaseId: string): Promise<TicketPurchase> {
    const encoded = encodeURIComponent(purchaseId.trim());
    const res = await apiRequest<TicketPurchase>(`/ticket-purchases/${encoded}`, {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('Ticket purchase record not returned.');
    }
    return res.data;
  },

  async cancelPurchase(purchaseId: string): Promise<void> {
    const encoded = encodeURIComponent(purchaseId.trim());
    await apiRequest<null>(`/ticket-purchases/${encoded}/cancel`, {
      method: 'PUT',
    });
  },

  // Payments
  async createPayment(input: CreateTicketPaymentInput): Promise<TicketPayment> {
    const res = await apiRequest<TicketPayment>('/ticket-payments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Payment creation succeeded without payment data.');
    }
    return res.data;
  },

  async listPayments(): Promise<TicketPayment[]> {
    const res = await apiRequest<TicketPayment[]>('/ticket-payments', {
      method: 'GET',
    });
    return res.data ?? [];
  },

  async getPayment(paymentId: string): Promise<TicketPayment> {
    const encoded = encodeURIComponent(paymentId.trim());
    const res = await apiRequest<TicketPayment>(`/ticket-payments/${encoded}`, {
      method: 'GET',
    });
    if (!res.data) {
      throw new Error('Payment record not returned.');
    }
    return res.data;
  },

  async verifyPayment(input: VerifyTicketPaymentInput): Promise<TicketPayment> {
    const res = await apiRequest<TicketPayment>('/ticket-payments/verify', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Payment verification succeeded without payment data.');
    }
    return res.data;
  },

  async listUnverifiedPayments(): Promise<TicketPayment[]> {
    const res = await apiRequest<TicketPayment[]>('/ticket-payments/unverified', {
      method: 'GET',
    });
    return res.data ?? [];
  },

  // Scans & Attendance
  async scanTicket(input: ScanTicketInput): Promise<TicketScan> {
    const res = await apiRequest<TicketScan>('/ticket-scans', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.data) {
      throw new Error('Ticket scan succeeded without scan result.');
    }
    return res.data;
  },

  async listMyScans(): Promise<TicketScan[]> {
    const res = await apiRequest<TicketScan[]>('/ticket-scans', {
      method: 'GET',
    });
    return res.data ?? [];
  },

  async getAttendance(eventId?: string): Promise<AttendanceSummary> {
    const query = eventId?.trim()
      ? `?event_id=${encodeURIComponent(eventId.trim())}`
      : '';
    const res = await apiRequest<AttendanceSummary>(
      `/ticket-scans/attendance${query}`,
      { method: 'GET' },
    );
    return (
      res.data ?? {
        total_valid_scans: 0,
        checked_in_tickets: 0,
        by_event: [],
        records: [],
      }
    );
  },
};

