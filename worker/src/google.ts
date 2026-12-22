import { ApiError } from './http';

export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
export const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
export const CALENDAR_ACCESS_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
export const CALENDAR_SCOPE = `openid email ${CALENDAR_ACCESS_SCOPE}`;
export const GOOGLE_TIMEOUT_MS = 8000;
export const EVENT_ID_RE = /^[A-Za-z0-9_-]{5,1024}$/;

export interface GoogleClient {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetchImpl: typeof fetch;
}

export const MESSAGES_CALENDAR = {
  CALENDAR_NOT_CONNECTED: 'Google Calendar is not connected',
  CALENDAR_RECONNECT_REQUIRED: 'Reconnect Google Calendar',
  CALENDAR_UPSTREAM_ERROR: 'Google Calendar did not respond',
  CALENDAR_NOT_CONFIGURED: 'Google Calendar is not configured',
} as const;

export function upstreamError(): ApiError {
  return new ApiError(502, 'CALENDAR_UPSTREAM_ERROR', MESSAGES_CALENDAR.CALENDAR_UPSTREAM_ERROR);
}

export function reconnectRequired(): ApiError {
  return new ApiError(409, 'CALENDAR_RECONNECT_REQUIRED', MESSAGES_CALENDAR.CALENDAR_RECONNECT_REQUIRED);
}

// 8 s per call; network failure or timeout is an upstream error. Google error bodies are never forwarded.
async function call(fetchImpl: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOOGLE_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch {
    throw upstreamError();
  } finally {
    clearTimeout(timer);
  }
}

async function json<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function form(values: Record<string, string>): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(values).toString(),
  };
}

// Reads the email claim from an id_token received directly from Google's token endpoint over TLS.
function emailFromIdToken(idToken: unknown): string {
  if (typeof idToken !== 'string') return '';
  try {
    const part = idToken.split('.')[1] ?? '';
    const payload = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as { email?: unknown };
    return typeof payload.email === 'string' ? payload.email : '';
  } catch {
    return '';
  }
}

export async function exchangeCode(
  client: GoogleClient,
  code: string,
): Promise<{ refreshToken: string; accessToken: string; email: string; scope: string } | null> {
  const response = await call(
    client.fetchImpl,
    GOOGLE_TOKEN_URL,
    form({
      code,
      client_id: client.clientId,
      client_secret: client.clientSecret,
      redirect_uri: client.redirectUri,
      grant_type: 'authorization_code',
    }),
  );
  if (!response.ok) return null;
  const body = await json<Record<string, unknown>>(response);
  if (typeof body?.refresh_token !== 'string' || typeof body.access_token !== 'string') return null;
  return {
    refreshToken: body.refresh_token,
    accessToken: body.access_token,
    email: emailFromIdToken(body.id_token),
    scope: typeof body.scope === 'string' ? body.scope : CALENDAR_SCOPE,
  };
}

// invalid_grant (and any other 400/401 from the token endpoint) means the user must reconnect.
export async function refreshAccessToken(
  client: GoogleClient,
  refreshToken: string,
): Promise<{ accessToken: string; rotatedRefreshToken: string | null }> {
  const response = await call(
    client.fetchImpl,
    GOOGLE_TOKEN_URL,
    form({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  );
  if (response.status === 400 || response.status === 401) throw reconnectRequired();
  if (!response.ok) throw upstreamError();
  const body = await json<Record<string, unknown>>(response);
  if (typeof body?.access_token !== 'string') throw upstreamError();
  const rotated = typeof body.refresh_token === 'string' && body.refresh_token !== refreshToken;
  return { accessToken: body.access_token, rotatedRefreshToken: rotated ? (body.refresh_token as string) : null };
}

export async function revokeToken(fetchImpl: typeof fetch, token: string): Promise<boolean> {
  try {
    const response = await call(fetchImpl, GOOGLE_REVOKE_URL, form({ token }));
    return response.ok;
  } catch {
    return false;
  }
}

function bearer(accessToken: string, body?: unknown): RequestInit {
  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

function checked(response: Response): Response {
  if (response.status === 401) throw reconnectRequired();
  if (!response.ok) throw upstreamError();
  return response;
}

export async function createCalendar(fetchImpl: typeof fetch, accessToken: string, timeZone: string): Promise<string> {
  const response = checked(
    await call(fetchImpl, `${CALENDAR_API}/calendars`, {
      method: 'POST',
      ...bearer(accessToken, { summary: 'Syncore', timeZone }),
    }),
  );
  const body = await json<{ id?: unknown }>(response);
  if (typeof body?.id !== 'string' || body.id.length === 0) throw upstreamError();
  return body.id;
}

// 404 counts as already deleted.
export async function deleteCalendar(fetchImpl: typeof fetch, accessToken: string, calendarId: string): Promise<void> {
  const response = await call(fetchImpl, `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}`, {
    method: 'DELETE',
    ...bearer(accessToken),
  });
  if (response.status === 404 || response.status === 410) return;
  checked(response);
}

export interface EventResource {
  summary: string;
  description: string;
  start: { date: string } | { dateTime: string };
  end: { date: string } | { dateTime: string };
  extendedProperties: { private: { syncoreTaskId: string } };
}

function eventsUrl(calendarId: string, eventId?: string): string {
  const base = `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events`;
  return eventId ? `${base}/${encodeURIComponent(eventId)}` : base;
}

async function eventIdOf(response: Response): Promise<string> {
  const body = await json<{ id?: unknown }>(response);
  if (typeof body?.id !== 'string' || !EVENT_ID_RE.test(body.id)) throw upstreamError();
  return body.id;
}

// Returns null when the event no longer exists (404/410), so the caller can find-or-create.
export async function patchEvent(
  fetchImpl: typeof fetch,
  accessToken: string,
  calendarId: string,
  eventId: string,
  event: EventResource,
): Promise<string | null> {
  const response = await call(fetchImpl, eventsUrl(calendarId, eventId), { method: 'PATCH', ...bearer(accessToken, event) });
  if (response.status === 404 || response.status === 410) return null;
  return eventIdOf(checked(response));
}

export async function insertEvent(
  fetchImpl: typeof fetch,
  accessToken: string,
  calendarId: string,
  event: EventResource,
): Promise<string> {
  const response = await call(fetchImpl, eventsUrl(calendarId), { method: 'POST', ...bearer(accessToken, event) });
  return eventIdOf(checked(response));
}

// FAIL-13: the deterministic syncoreTaskId property finds an event created by an earlier attempt.
export async function findEventIds(
  fetchImpl: typeof fetch,
  accessToken: string,
  calendarId: string,
  taskId: string,
): Promise<string[]> {
  const query = new URLSearchParams({ privateExtendedProperty: `syncoreTaskId=${taskId}`, maxResults: '2' });
  const response = checked(
    await call(fetchImpl, `${eventsUrl(calendarId)}?${query.toString()}`, { method: 'GET', ...bearer(accessToken) }),
  );
  const body = await json<{ items?: { id?: unknown }[] }>(response);
  return (body?.items ?? [])
    .map((item) => item.id)
    .filter((id): id is string => typeof id === 'string' && EVENT_ID_RE.test(id));
}

// 404/410 counts as success (already gone).
export async function deleteEvent(
  fetchImpl: typeof fetch,
  accessToken: string,
  calendarId: string,
  eventId: string,
): Promise<void> {
  const response = await call(fetchImpl, eventsUrl(calendarId, eventId), { method: 'DELETE', ...bearer(accessToken) });
  if (response.status === 404 || response.status === 410) return;
  checked(response);
}
