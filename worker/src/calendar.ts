import { z } from 'zod';

import type { App, AppContext, Deps, Env } from './context';
import { readBody } from './context';
import { decryptCreds, encryptCreds, type GoogleCreds } from './crypto';
import {
  CALENDAR_ACCESS_SCOPE,
  CALENDAR_SCOPE,
  EVENT_ID_RE,
  MESSAGES_CALENDAR,
  createCalendar,
  deleteCalendar,
  deleteEvent,
  exchangeCode,
  findEventIds,
  insertEvent,
  patchEvent,
  reconnectRequired,
  refreshAccessToken,
  revokeToken,
  type EventResource,
  type GoogleClient,
} from './google';
import { CSP, htmlPage, randomState, SUCCESS_HTML } from './googleAuth';
import { ApiError, MESSAGES, ok } from './http';
import { consumeRateLimit, limitError, nextUtcHour, parseLimit, utcHour } from './ratelimit';
import { dateString, timeString } from './schema';

export const CONNECT_STATE_TTL = 600;
const CONNECT_COUNTER_TTL = 7200;
const MAX_EVENT_MS = 24 * 60 * 60 * 1000;
const STATE_RE = /^[0-9a-f]{64}$/;

export const CONNECT_HTML = {
  success: SUCCESS_HTML,
  cancelled: htmlPage('Connection cancelled.', 'You can return to Syncore.'),
  failed: htmlPage('Could not connect Google Calendar.', 'Return to Syncore and try again.'),
  expired: htmlPage('This link expired.', 'Return to Syncore and try again.'),
  used: htmlPage('This link was already used.', 'Return to Syncore.'),
};

interface ConnectState {
  uid: string;
  timeZone: string;
  status: 'pending' | 'connected' | 'error';
  calendarEmail: string | null;
  errorCode: 'ACCESS_DENIED' | 'GOOGLE_CONNECT_FAILED' | null;
  createdAt: number;
}

const credsKey = (uid: string) => `google:creds:${uid}`;
const stateKey = (state: string) => `oauth:state:${state}`;

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const connectStartBody = z.strictObject({ timeZone: z.string().min(1).max(64).refine(isTimeZone) });
const connectNativeBody = z.strictObject({
  code: z.string().min(1).max(2048),
  timeZone: z.string().min(1).max(64).refine(isTimeZone),
});
const connectStatusBody = z.strictObject({ state: z.string().regex(STATE_RE) });
const disconnectBody = z.strictObject({ deleteCalendar: z.boolean() });

const taskId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const eventId = z.string().regex(EVENT_ID_RE).nullable().optional();
const isoString = z.string().refine((value) => !Number.isNaN(Date.parse(value)) && /^\d{4}-\d{2}-\d{2}T/.test(value));

// API-8: strict objects, so calendarId, timeZone, uid, or any unknown key is rejected.
const syncBody = z.discriminatedUnion('action', [
  z
    .strictObject({
      taskId,
      action: z.literal('upsert'),
      eventId,
      title: z.string().trim().min(1).max(120),
      notes: z.string().max(1000).optional(),
      dueDate: dateString,
      dueTime: timeString.nullable().optional(),
      startIso: isoString.optional(),
      endIso: isoString.optional(),
    })
    .refine(
      (body) => {
        if (!body.dueTime) return true;
        if (!body.startIso || !body.endIso) return false;
        const span = Date.parse(body.endIso) - Date.parse(body.startIso);
        return span > 0 && span <= MAX_EVENT_MS;
      },
      { path: ['startIso'], message: 'timed_range_invalid' },
    ),
  z.strictObject({ taskId, action: z.literal('delete'), eventId }),
]);
type UpsertBody = Extract<z.infer<typeof syncBody>, { action: 'upsert' }>;

// The Calendar flow may share the sign-in OAuth client: one Web client with both redirect URIs (gap-analysis G-19).
function googleClient(env: Env, fetchImpl: typeof fetch): GoogleClient | null {
  const clientId = env.GOOGLE_CLIENT_ID || env.GOOGLE_AUTH_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_ID ? env.GOOGLE_CLIENT_SECRET : env.GOOGLE_AUTH_CLIENT_SECRET;
  const redirectUri = env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri, fetchImpl };
}

function requireClient(env: Env, fetchImpl: typeof fetch): GoogleClient {
  const client = googleClient(env, fetchImpl);
  if (!client) throw new ApiError(503, 'CALENDAR_NOT_CONFIGURED', MESSAGES_CALENDAR.CALENDAR_NOT_CONFIGURED);
  return client;
}

async function readState(env: Env, state: string): Promise<ConnectState | null> {
  if (!STATE_RE.test(state)) return null;
  const raw = await env.SYNCORE_KV.get(stateKey(state));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ConnectState;
    return typeof parsed?.uid === 'string' && typeof parsed.status === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

async function writeState(env: Env, state: string, record: ConnectState, now: number): Promise<void> {
  // KV put resets TTL; keep the original 600 s window (minimum 60 s, KV's floor).
  const remaining = Math.ceil(CONNECT_STATE_TTL - (now - record.createdAt) / 1000);
  await env.SYNCORE_KV.put(stateKey(state), JSON.stringify(record), { expirationTtl: Math.max(60, remaining) });
}

async function loadCreds(env: Env, uid: string): Promise<{ creds: GoogleCreds | null; exists: boolean }> {
  const raw = await env.SYNCORE_KV.get(credsKey(uid));
  if (!raw) return { creds: null, exists: false };
  return { creds: await decryptCreds(env.TOKEN_ENCRYPTION_KEY, uid, raw), exists: true };
}

async function saveCreds(env: Env, uid: string, creds: GoogleCreds): Promise<void> {
  await env.SYNCORE_KV.put(credsKey(uid), await encryptCreds(env.TOKEN_ENCRYPTION_KEY, uid, creds));
}

// Refreshes an access token and stores a rotated refresh token if Google issued one.
async function accessTokenFor(env: Env, uid: string, creds: GoogleCreds, client: GoogleClient): Promise<string> {
  const { accessToken, rotatedRefreshToken } = await refreshAccessToken(client, creds.refreshToken);
  if (rotatedRefreshToken) await saveCreds(env, uid, { ...creds, refreshToken: rotatedRefreshToken });
  return accessToken;
}

async function connectedCreds(c: AppContext, deps: Deps) {
  const uid = c.get('uid');
  const { creds, exists } = await loadCreds(c.env, uid);
  if (!exists) throw new ApiError(409, 'CALENDAR_NOT_CONNECTED', MESSAGES_CALENDAR.CALENDAR_NOT_CONNECTED);
  if (!creds) throw reconnectRequired();
  const client = requireClient(c.env, deps.fetchImpl);
  const accessToken = await accessTokenFor(c.env, uid, creds, client);
  return { creds, accessToken };
}

async function limitConnect(c: AppContext, deps: Deps, now: number): Promise<void> {
  const result = await consumeRateLimit(
    c.env.SYNCORE_KV,
    `ratelimit:connect:${c.get('uid')}:${utcHour(now)}`,
    parseLimit(c.env.CONNECT_HOURLY_LIMIT, 10),
    CONNECT_COUNTER_TTL,
    nextUtcHour(now),
    now,
    (event) => deps.log({ level: 'warn', requestId: c.get('requestId'), uidHash: c.get('uidHash'), event }),
  );
  if (!result.allowed) throw limitError('RATE_LIMITED', MESSAGES.RATE_LIMITED, result.retryAfterSeconds);
}

function nextDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1, (day ?? 1) + 1)).toISOString().slice(0, 10);
}

export function buildEvent(body: UpsertBody): EventResource {
  const notes = body.notes?.trim() ?? '';
  const timed = Boolean(body.dueTime && body.startIso && body.endIso);
  return {
    summary: body.title.trim(),
    description: `${notes ? `${notes}\n\n` : ''}Managed by Syncore`,
    start: timed ? { dateTime: body.startIso as string } : { date: body.dueDate },
    end: timed ? { dateTime: body.endIso as string } : { date: nextDate(body.dueDate) },
    extendedProperties: { private: { syncoreTaskId: body.taskId } },
  };
}

function html(c: AppContext, page: string, status: 200 | 400 | 500 | 502) {
  return c.html(page, status, { 'Content-Security-Policy': CSP });
}

export function registerCalendarRoutes(app: App, deps: Deps) {
  // API-4
  app.post('/v1/calendar/connect/start', async (c) => {
    const body = await readBody(c, connectStartBody);
    const client = requireClient(c.env, deps.fetchImpl);
    const uid = c.get('uid');
    const now = deps.now();
    await limitConnect(c, deps, now);
    const state = randomState();
    const record: ConnectState = {
      uid,
      timeZone: body.timeZone,
      status: 'pending',
      calendarEmail: null,
      errorCode: null,
      createdAt: now,
    };
    await c.env.SYNCORE_KV.put(stateKey(state), JSON.stringify(record), { expirationTtl: CONNECT_STATE_TTL });
    const params = new URLSearchParams({
      client_id: client.clientId,
      redirect_uri: client.redirectUri,
      response_type: 'code',
      scope: CALENDAR_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });
    return c.json(ok({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, state }));
  });

  // Native Google sign-in: the app sends the server auth code from the account picker, so no browser consent is needed.
  app.post('/v1/calendar/connect/native', async (c) => {
    const body = await readBody(c, connectNativeBody);
    const client = requireClient(c.env, deps.fetchImpl);
    const uid = c.get('uid');
    const now = deps.now();
    await limitConnect(c, deps, now);
    const { creds } = await loadCreds(c.env, uid);
    if (creds) {
      // Google sends a refresh token only on first consent, so a connection that still works is kept as it is.
      try {
        await accessTokenFor(c.env, uid, creds, client);
        return c.json(ok({ connected: true, calendarEmail: creds.calendarEmail }));
      } catch (error) {
        if (!(error instanceof ApiError && error.code === 'CALENDAR_RECONNECT_REQUIRED')) throw error;
      }
    }
    // Codes issued to an Android app are exchanged with an empty redirect URI.
    const tokens = await exchangeCode({ ...client, redirectUri: '' }, body.code);
    if (!tokens || !tokens.scope.split(' ').includes(CALENDAR_ACCESS_SCOPE)) throw reconnectRequired();
    const calendarId =
      creds?.calendarEmail === tokens.email
        ? creds.calendarId
        : await createCalendar(deps.fetchImpl, tokens.accessToken, body.timeZone);
    await saveCreds(c.env, uid, {
      refreshToken: tokens.refreshToken,
      calendarId,
      calendarEmail: tokens.email,
      timeZone: body.timeZone,
      scopes: tokens.scope,
      connectedAt: new Date(now).toISOString(),
    });
    return c.json(ok({ connected: true, calendarEmail: tokens.email }));
  });

  // API-5: no Firebase auth; protected by the single-use state. No dynamic data in the HTML.
  app.get('/oauth/google/callback', async (c) => {
    const state = c.req.query('state') ?? '';
    const record = await readState(c.env, state);
    if (!record) return html(c, CONNECT_HTML.expired, 400);
    if (record.status !== 'pending') return html(c, CONNECT_HTML.used, 400);
    const now = deps.now();
    const fail = async (errorCode: ConnectState['errorCode']) =>
      writeState(c.env, state, { ...record, status: 'error', errorCode }, now);

    if (c.req.query('error')) {
      await fail('ACCESS_DENIED');
      return html(c, CONNECT_HTML.cancelled, 200);
    }
    const code = c.req.query('code');
    const client = googleClient(c.env, deps.fetchImpl);
    if (!code || !client) {
      await fail('GOOGLE_CONNECT_FAILED');
      return html(c, CONNECT_HTML.failed, 502);
    }
    try {
      const tokens = await exchangeCode(client, code);
      if (!tokens) throw new Error('exchange_failed');
      const existing = await loadCreds(c.env, record.uid);
      const calendarId =
        existing.creds?.calendarId || (await createCalendar(deps.fetchImpl, tokens.accessToken, record.timeZone));
      await saveCreds(c.env, record.uid, {
        refreshToken: tokens.refreshToken,
        calendarId,
        calendarEmail: tokens.email,
        timeZone: record.timeZone,
        scopes: tokens.scope,
        connectedAt: new Date(now).toISOString(),
      });
      await writeState(c.env, state, { ...record, status: 'connected', calendarEmail: tokens.email, errorCode: null }, now);
      return html(c, CONNECT_HTML.success, 200);
    } catch {
      c.set('errorCode', 'GOOGLE_CONNECT_FAILED');
      await fail('GOOGLE_CONNECT_FAILED');
      return html(c, CONNECT_HTML.failed, 502);
    }
  });

  // API-6: read-only; another user's state is reported as not found.
  app.post('/v1/calendar/connect/status', async (c) => {
    const body = await readBody(c, connectStatusBody);
    const record = await readState(c.env, body.state);
    if (!record) return c.json(ok({ status: 'expired', calendarEmail: null, errorCode: null }));
    if (record.uid !== c.get('uid')) throw new ApiError(404, 'NOT_FOUND', MESSAGES.NOT_FOUND);
    return c.json(
      ok({
        status: record.status,
        calendarEmail: record.status === 'connected' ? record.calendarEmail : null,
        errorCode: record.errorCode,
      }),
    );
  });

  // API-7
  app.get('/v1/calendar/connection', async (c) => {
    const uid = c.get('uid');
    const { creds, exists } = await loadCreds(c.env, uid);
    if (!exists) return c.json(ok({ connected: false, calendarEmail: null, needsReconnect: false }));
    if (!creds) return c.json(ok({ connected: false, calendarEmail: null, needsReconnect: true }));
    const client = requireClient(c.env, deps.fetchImpl);
    try {
      await accessTokenFor(c.env, uid, creds, client);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CALENDAR_RECONNECT_REQUIRED') {
        return c.json(ok({ connected: false, calendarEmail: creds.calendarEmail, needsReconnect: true }));
      }
      throw error;
    }
    return c.json(ok({ connected: true, calendarEmail: creds.calendarEmail, needsReconnect: false }));
  });

  // API-8: calendarId comes only from the decrypted creds.
  app.post('/v1/calendar/sync', async (c) => {
    const body = await readBody(c, syncBody);
    const { creds, accessToken } = await connectedCreds(c, deps);
    const { calendarId } = creds;
    if (body.action === 'delete') {
      // Without a stored eventId, remove whatever an earlier attempt created for this task.
      const ids = body.eventId ? [body.eventId] : await findEventIds(deps.fetchImpl, accessToken, calendarId, body.taskId);
      for (const id of ids) await deleteEvent(deps.fetchImpl, accessToken, calendarId, id);
      return c.json(ok({ deleted: true }));
    }
    const event = buildEvent(body);
    if (body.eventId) {
      const patched = await patchEvent(deps.fetchImpl, accessToken, calendarId, body.eventId, event);
      if (patched) return c.json(ok({ eventId: patched, calendarId }));
    }
    const [found] = await findEventIds(deps.fetchImpl, accessToken, calendarId, body.taskId);
    const adopted = found ? await patchEvent(deps.fetchImpl, accessToken, calendarId, found, event) : null;
    const id = adopted ?? (await insertEvent(deps.fetchImpl, accessToken, calendarId, event));
    return c.json(ok({ eventId: id, calendarId }));
  });

  // API-9
  app.post('/v1/calendar/disconnect', async (c) => {
    const body = await readBody(c, disconnectBody);
    const uid = c.get('uid');
    const { creds, exists } = await loadCreds(c.env, uid);
    if (!exists) return c.json(ok({ connected: false, calendarDeleted: false }));
    let calendarDeleted = false;
    // Undecryptable creds hold nothing usable: drop them so the user is not stuck.
    if (creds) {
      const client = requireClient(c.env, deps.fetchImpl);
      if (body.deleteCalendar) {
        let accessToken: string | null = null;
        try {
          accessToken = await accessTokenFor(c.env, uid, creds, client);
        } catch (error) {
          // Access already revoked by the user: the calendar cannot be reached, so cleanup continues.
          if (!(error instanceof ApiError && error.code === 'CALENDAR_RECONNECT_REQUIRED')) throw error;
        }
        if (accessToken) {
          await deleteCalendar(deps.fetchImpl, accessToken, creds.calendarId);
          calendarDeleted = true;
        }
      }
      const revoked = await revokeToken(deps.fetchImpl, creds.refreshToken);
      if (!revoked) deps.log({ level: 'warn', requestId: c.get('requestId'), uidHash: c.get('uidHash'), event: 'revoke_failed' });
    }
    await c.env.SYNCORE_KV.delete(credsKey(uid));
    return c.json(ok({ connected: false, calendarDeleted }));
  });
}
