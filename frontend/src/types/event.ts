export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

export const EVENT_STATUSES: readonly EventStatus[] = [
  'draft',
  'published',
  'cancelled',
  'completed',
] as const;

export interface Event {
  id: string;
  organizer_id: string;
  title: string;
  description: string;
  venue: string;
  staff: string[];
  start_time: string;
  end_time: string;
  image_url?: string | null;
  status: EventStatus;
  created_at: string;
  updated_at: string;
}

export interface EditEventInput {
  title: string;
  description: string;
  venue: string;
  start_time: string;
  end_time: string;
  image_url?: string | null;
  staff: string[];
}

