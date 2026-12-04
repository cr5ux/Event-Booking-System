import type { StandardResponse } from '../types/api';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  '/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;
  requestId?: string;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Record<string, unknown>,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

/**
 * Parses JSON even if a handler accidentally writes a second JSON payload after an error.
 */
function parseFirstJsonObject<T>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const boundary = trimmed.indexOf('}{');
    if (boundary !== -1) {
      try {
        return JSON.parse(trimmed.slice(0, boundary + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function apiRequest<T>(path: string,init: RequestInit = {},): Promise<StandardResponse<T>> {

  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  const parsed = parseFirstJsonObject<StandardResponse<T>>(text);

  if (!response.ok || (parsed && !parsed.success)) {

    const message =
      parsed?.error?.message ||
      parsed?.message ||
      `Request failed with status ${response.status}`;
    const code = parsed?.error?.code || 'REQUEST_FAILED';
    
    throw new ApiError(
      message,
      response.status,
      code,
      parsed?.error?.details,
      parsed?.request_id,
    );
  }

  if (!parsed) {
    throw new ApiError('Unexpected empty or invalid response from server.', response.status);
  }

  return parsed;
}

export async function apiRawGet<T>(path: string): Promise<T> {

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  const text = await response.text();
  const parsed = parseFirstJsonObject<T>(text);
  if (!parsed) {
    throw new ApiError(`Request failed with status ${response.status}`, response.status);
  }
  return parsed;
}
