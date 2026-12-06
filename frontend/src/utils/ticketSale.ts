import type { TicketType } from '../types/ticket';

export interface TicketSaleStatus {
  open: boolean;
  reason?: string;
}

export function getTicketSaleStatus(tt: TicketType, nowMs = Date.now()): TicketSaleStatus {
  if (!tt.active) {
    return { open: false, reason: 'inactive' };
  }
  if (tt.sale_start) {
    const startMs = new Date(tt.sale_start).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return {
        open: false,
        reason: `opens ${new Date(tt.sale_start).toLocaleString()}`,
      };
    }
  }
  if (tt.sale_end) {
    const endMs = new Date(tt.sale_end).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) {
      return {
        open: false,
        reason: 'sales ended',
      };
    }
  }
  return { open: true };
}

export function formatSaleWindow(saleStart?: string | null, saleEnd?: string | null): string {
  if (!saleStart && !saleEnd) return 'Always open';
  const fmt = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
  };
  if (saleStart && saleEnd) return `${fmt(saleStart)} – ${fmt(saleEnd)}`;
  if (saleStart) return `From ${fmt(saleStart)}`;
  return `Until ${fmt(saleEnd as string)}`;
}

