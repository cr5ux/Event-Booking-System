export interface ErrorInfo {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  field?: string;
}

export interface StandardResponse<T = unknown> {
  success: boolean;
  status: number;
  message?: string;
  data?: T;
  error?: ErrorInfo;
  timestamp: string;
  request_id?: string;
}

export interface PaginationInfo {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
  next_page?: number;
  previous_page?: number;
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
  value?: string;
}

export interface ErrorResponseDTO {
  error: string;
  success: boolean;
  code?: string;
}

export interface HealthResponse {
  status: 'ok' | 'unavailable';
  database: 'connected' | 'disconnected';
}
