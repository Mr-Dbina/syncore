import { AppError } from '@/lib/errors';
import { callWorker } from '@/lib/worker';

import type { CalendarSyncPayload } from '../tasks/calendarSync';

const STATE_RE = /^[0-9a-f]{64}$/;
const GOOGLE_AUTH_URL_PREFIX = 'https://accounts.google.com/';

export interface ConnectStatus {
  status: 'pending' | 'connected' | 'error' | 'expired';
  calendarEmail: string | null;
  errorCode: 'ACCESS_DENIED' | 'GOOGLE_CONNECT_FAILED' | null;
}

export interface Connection {
  connected: boolean;
  calendarEmail: string | null;
  needsReconnect: boolean;
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

// API-4
export async function startConnect(timeZone: string = deviceTimeZone()): Promise<{ url: string; state: string }> {
  const data = await callWorker<{ url?: unknown; state?: unknown }>('/v1/calendar/connect/start', {
    body: { timeZone },
  });
  if (
    typeof data?.url !== 'string' ||
    !data.url.startsWith(GOOGLE_AUTH_URL_PREFIX) ||
    typeof data.state !== 'string' ||
    !STATE_RE.test(data.state)
  ) {
    throw new AppError('INTERNAL_ERROR', "Couldn't connect Google Calendar.", true);
  }
  return { url: data.url, state: data.state };
}

// Connects with the one-time code from native Google sign-in, so there is no second consent screen.
export function connectNative(
  code: string,
  timeZone: string = deviceTimeZone(),
): Promise<{ connected: true; calendarEmail: string }> {
  return callWorker('/v1/calendar/connect/native', { body: { code, timeZone } });
}

// API-6
export function connectStatus(state: string): Promise<ConnectStatus> {
  return callWorker<ConnectStatus>('/v1/calendar/connect/status', { body: { state } });
}

// API-7
export function getConnection(): Promise<Connection> {
  return callWorker<Connection>('/v1/calendar/connection', { method: 'GET' });
}

// API-8
export function syncEvent(payload: CalendarSyncPayload): Promise<{ eventId: string; calendarId: string }> {
  return callWorker('/v1/calendar/sync', { body: payload });
}

// API-9
export function disconnectCalendar(deleteCalendar: boolean): Promise<{ connected: false; calendarDeleted: boolean }> {
  return callWorker('/v1/calendar/disconnect', { body: { deleteCalendar } });
}
