import { beforeEach, describe, expect, it } from 'vitest';

import { decryptCreds, encryptCreds, type GoogleCreds } from '../src/crypto';
import { createApp, type Env } from '../src/index';
import { NOW, captureLogs, expectReturnsToApp, makeEnv, makeSigner, type Signer } from './helpers';

// 32 zero-free test bytes, base64. Test-only key.
const KEY = btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => i + 1)));
const REFRESH = 'refresh-token-SECRET-1';
const ACCESS = 'access-token-SECRET-2';
const CAL_ID = 'abc123@group.calendar.google.com';
const EMAIL = 'alice@gmail.com';

function idToken(email: string) {
  const part = btoa(JSON.stringify({ email })).replace(/=+$/, '');
  return `x.${part}.y`;
}

const creds: GoogleCreds = {
  refreshToken: REFRESH,
  calendarId: CAL_ID,
  calendarEmail: EMAIL,
  timeZone: 'Asia/Manila',
  scopes: 'openid email https://www.googleapis.com/auth/calendar.app.created',
  connectedAt: '2026-12-22T10:00:00.000Z',
};

interface Call {
  method: string;
  url: string;
  body: string;
}

type Handler = (call: Call) => Response | Error | undefined;

function json(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// Google stand-in: the first matching handler answers; unmatched calls fail the test.
function google(handlers: Handler[]) {
  const calls: Call[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { method: init?.method ?? 'GET', url: String(input), body: String(init?.body ?? '') };
    calls.push(call);
    for (const handler of handlers) {
      const result = handler(call);
      if (result instanceof Error) throw result;
      if (result) return result;
    }
    throw new Error(`unexpected fetch ${call.method} ${call.url}`);
  }) as typeof fetch;
  return { impl, calls };
}

const tokenOk: Handler = (call) =>
  call.url.includes('oauth2.googleapis.com/token') && call.body.includes('grant_type=refresh_token')
    ? json(200, { access_token: ACCESS, expires_in: 3600 })
    : undefined;
const tokenRevoked: Handler = (call) =>
  call.url.includes('oauth2.googleapis.com/token') ? json(400, { error: 'invalid_grant' }) : undefined;
const revokeOk: Handler = (call) => (call.url.includes('/revoke') ? json(200) : undefined);

const calendarEnv = {
  TOKEN_ENCRYPTION_KEY: KEY,
  GOOGLE_CLIENT_ID: 'cal-client',
  GOOGLE_CLIENT_SECRET: 'cal-secret-VALUE',
  GOOGLE_REDIRECT_URI: 'https://worker.example/oauth/google/callback',
};

let signer: Signer;
let token: string;

beforeEach(async () => {
  signer = await makeSigner();
  token = await signer.sign();
});

function setup(handlers: Handler[] = [], overrides: Partial<Env> = {}) {
  const { env, store } = makeEnv({ ...calendarEnv, ...overrides });
  const mock = google(handlers);
  const logs = captureLogs();
  const app = createApp({ fetchImpl: mock.impl, jwks: signer.jwks, now: () => NOW, log: logs.log });
  const post = (path: string, body: unknown, auth: string | null = token) =>
    app.request(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
        body: JSON.stringify(body),
      },
      env,
    );
  const get = (path: string, auth: string | null = token) =>
    app.request(path, { headers: auth ? { Authorization: `Bearer ${auth}` } : {} }, env);
  return { app, env, store, calls: mock.calls, logs, post, get };
}

async function seedCreds(env: Env, uid = 'user-alice', value: GoogleCreds = creds) {
  await env.SYNCORE_KV.put(`google:creds:${uid}`, await encryptCreds(KEY, uid, value));
}

async function body<T = Record<string, unknown>>(response: Response) {
  return (await response.json()) as { success: boolean; data: T; error: { code: string } | null };
}

describe('protected calendar routes', () => {
  it.each([
    ['POST', '/v1/calendar/connect/start'],
    ['POST', '/v1/calendar/connect/native'],
    ['POST', '/v1/calendar/connect/status'],
    ['GET', '/v1/calendar/connection'],
    ['POST', '/v1/calendar/sync'],
    ['POST', '/v1/calendar/disconnect'],
  ])('%s %s rejects a missing or invalid token with 401 before any upstream call', async (method, path) => {
    const t = setup();
    for (const auth of [null, 'not-a-jwt', await signer.sign({ aud: 'other-project' })]) {
      const response =
        method === 'GET' ? await t.get(path, auth) : await t.post(path, { timeZone: 'Asia/Manila' }, auth);
      expect(response.status).toBe(401);
      expect((await body(response)).error?.code).toBe('UNAUTHORIZED');
    }
    expect(t.calls).toHaveLength(0);
  });
});

describe('TEST-17 credential encryption', () => {
  it('round-trips, binds to uid, and leaves no plaintext in the envelope', async () => {
    const sealed = await encryptCreds(KEY, 'user-alice', creds);
    expect(sealed).not.toContain(REFRESH);
    expect(atob(sealed)).not.toContain(REFRESH);
    expect(atob(sealed).charCodeAt(0)).toBe(1);
    await expect(decryptCreds(KEY, 'user-alice', sealed)).resolves.toEqual(creds);
    await expect(decryptCreds(KEY, 'user-bob', sealed)).resolves.toBeNull();
    const otherKey = btoa(String.fromCharCode(...Array.from({ length: 32 }, () => 7)));
    await expect(decryptCreds(otherKey, 'user-alice', sealed)).resolves.toBeNull();
    expect(await encryptCreds(KEY, 'user-alice', creds)).not.toBe(sealed);
  });

  it.each([undefined, '', btoa('short-key')])('fails closed with key %s', async (key) => {
    await expect(encryptCreds(key, 'user-alice', creds)).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
  });

  it('API-7 fails closed with 500 when the key is missing', async () => {
    const t = setup([tokenOk], { TOKEN_ENCRYPTION_KEY: undefined });
    await t.env.SYNCORE_KV.put('google:creds:user-alice', await encryptCreds(KEY, 'user-alice', creds));
    const response = await t.get('/v1/calendar/connection');
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain(REFRESH);
  });
});

describe('TEST-12 connect flow', () => {
  async function start(t: ReturnType<typeof setup>) {
    const response = await t.post('/v1/calendar/connect/start', { timeZone: 'Asia/Manila' });
    expect(response.status).toBe(200);
    return (await body<{ url: string; state: string }>(response)).data;
  }

  it('API-4 builds the consent URL with the exact params and stores pending state', async () => {
    const t = setup();
    const { url, state } = await start(t);
    expect(state).toMatch(/^[0-9a-f]{64}$/);
    const params = new URL(url).searchParams;
    expect(url.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')).toBe(true);
    expect(Object.fromEntries(params)).toEqual({
      client_id: 'cal-client',
      redirect_uri: 'https://worker.example/oauth/google/callback',
      response_type: 'code',
      scope: 'openid email https://www.googleapis.com/auth/calendar.app.created',
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });
    const stored = t.store.get(`oauth:state:${state}`);
    expect(stored?.ttl).toBe(600);
    expect(JSON.parse(stored?.value ?? '{}')).toMatchObject({ uid: 'user-alice', status: 'pending', timeZone: 'Asia/Manila' });
  });

  it('API-4 rejects an invalid time zone and unknown keys', async () => {
    const t = setup();
    expect((await t.post('/v1/calendar/connect/start', { timeZone: 'Mars/Base' })).status).toBe(400);
    expect((await t.post('/v1/calendar/connect/start', { timeZone: 'UTC', uid: 'x' })).status).toBe(400);
  });

  it('API-4 falls back to the sign-in OAuth client and reports 503 when none is set', async () => {
    const shared = setup([], {
      GOOGLE_CLIENT_ID: undefined,
      GOOGLE_CLIENT_SECRET: undefined,
      GOOGLE_AUTH_CLIENT_ID: 'auth-client',
      GOOGLE_AUTH_CLIENT_SECRET: 'auth-secret',
    });
    const { url } = await start(shared);
    expect(new URL(url).searchParams.get('client_id')).toBe('auth-client');
    const none = setup([], { GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined });
    const response = await none.post('/v1/calendar/connect/start', { timeZone: 'UTC' });
    expect(response.status).toBe(503);
    expect((await body(response)).error?.code).toBe('CALENDAR_NOT_CONFIGURED');
  });

  it('API-4 limits connect starts to 10 per hour', async () => {
    const t = setup();
    for (let i = 0; i < 10; i += 1) await start(t);
    const response = await t.post('/v1/calendar/connect/start', { timeZone: 'UTC' });
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBeTruthy();
    expect((await body(response)).error?.code).toBe('RATE_LIMITED');
  });

  const exchange: Handler = (call) =>
    call.url.includes('oauth2.googleapis.com/token') && call.body.includes('grant_type=authorization_code')
      ? json(200, { access_token: ACCESS, refresh_token: REFRESH, id_token: idToken(EMAIL), scope: 'openid email' })
      : undefined;
  const createCal: Handler = (call) =>
    call.method === 'POST' && call.url.endsWith('/calendar/v3/calendars') ? json(200, { id: CAL_ID }) : undefined;

  it('API-5 creates the Syncore calendar, stores ciphertext only, and API-6 reports connected', async () => {
    const t = setup([exchange, createCal]);
    const { state } = await start(t);
    const callback = await t.app.request(`/oauth/google/callback?state=${state}&code=auth-code`, {}, t.env);
    expect(callback.status).toBe(200);
    const page = await callback.text();
    await expectReturnsToApp(callback, page);
    for (const secret of [REFRESH, ACCESS, EMAIL, 'auth-code']) expect(page).not.toContain(secret);
    const createCall = t.calls.find((call) => call.url.endsWith('/calendars'));
    expect(JSON.parse(createCall?.body ?? '{}')).toEqual({ summary: 'Syncore', timeZone: 'Asia/Manila' });

    const raw = t.store.get('google:creds:user-alice')?.value ?? '';
    expect(raw).not.toContain(REFRESH);
    expect(atob(raw)).not.toContain(REFRESH);
    await expect(decryptCreds(KEY, 'user-alice', raw)).resolves.toMatchObject({ calendarId: CAL_ID, refreshToken: REFRESH });
    expect(JSON.stringify(t.logs.entries)).not.toMatch(/SECRET|alice@gmail|auth-code/);

    const status = await t.post('/v1/calendar/connect/status', { state });
    expect((await body(status)).data).toEqual({ status: 'connected', calendarEmail: EMAIL, errorCode: null });
  });

  it('API-5 refuses a replayed state', async () => {
    const t = setup([exchange, createCal]);
    const { state } = await start(t);
    await t.app.request(`/oauth/google/callback?state=${state}&code=c`, {}, t.env);
    const replay = await t.app.request(`/oauth/google/callback?state=${state}&code=c`, {}, t.env);
    expect(replay.status).toBe(400);
    expect(await replay.text()).toContain('already used');
  });

  it('API-5 rejects an unknown or malformed state', async () => {
    const t = setup();
    for (const state of ['f'.repeat(64), 'not-hex']) {
      const response = await t.app.request(`/oauth/google/callback?state=${state}&code=c`, {}, t.env);
      expect(response.status).toBe(400);
    }
    expect(t.calls).toHaveLength(0);
  });

  it('API-5 access_denied marks the state ACCESS_DENIED with HTML 200', async () => {
    const t = setup();
    const { state } = await start(t);
    const response = await t.app.request(`/oauth/google/callback?state=${state}&error=access_denied`, {}, t.env);
    expect(response.status).toBe(200);
    const status = await t.post('/v1/calendar/connect/status', { state });
    expect((await body(status)).data).toEqual({ status: 'error', calendarEmail: null, errorCode: 'ACCESS_DENIED' });
    expect(t.store.has('google:creds:user-alice')).toBe(false);
  });

  it('API-5 token exchange failure stores nothing and reports GOOGLE_CONNECT_FAILED', async () => {
    const t = setup([(call) => (call.url.includes('/token') ? json(400, { error: 'invalid_grant' }) : undefined)]);
    const { state } = await start(t);
    const response = await t.app.request(`/oauth/google/callback?state=${state}&code=c`, {}, t.env);
    expect(response.status).toBe(502);
    expect(t.store.has('google:creds:user-alice')).toBe(false);
    const status = await t.post('/v1/calendar/connect/status', { state });
    expect((await body(status)).data.errorCode).toBe('GOOGLE_CONNECT_FAILED');
  });

  it('API-5 missing refresh token is a failure', async () => {
    const t = setup([
      (call) => (call.url.includes('/token') ? json(200, { access_token: ACCESS, id_token: idToken(EMAIL) }) : undefined),
    ]);
    const { state } = await start(t);
    expect((await t.app.request(`/oauth/google/callback?state=${state}&code=c`, {}, t.env)).status).toBe(502);
    expect(t.store.has('google:creds:user-alice')).toBe(false);
  });

  it('reconnect reuses the stored calendarId without creating a new calendar', async () => {
    const t = setup([exchange]);
    await seedCreds(t.env, 'user-alice', { ...creds, refreshToken: 'old-refresh' });
    const { state } = await start(t);
    expect((await t.app.request(`/oauth/google/callback?state=${state}&code=c`, {}, t.env)).status).toBe(200);
    expect(t.calls.some((call) => call.url.endsWith('/calendars'))).toBe(false);
    const raw = t.store.get('google:creds:user-alice')?.value ?? '';
    await expect(decryptCreds(KEY, 'user-alice', raw)).resolves.toMatchObject({ calendarId: CAL_ID, refreshToken: REFRESH });
  });

  it('API-6 hides another user state with 404 and reports missing state as expired', async () => {
    const t = setup();
    const { state } = await start(t);
    const bob = await signer.sign({ sub: 'user-bob' });
    expect((await t.post('/v1/calendar/connect/status', { state }, bob)).status).toBe(404);
    const missing = await t.post('/v1/calendar/connect/status', { state: 'e'.repeat(64) });
    expect((await body(missing)).data.status).toBe('expired');
    expect((await t.post('/v1/calendar/connect/status', { state: 'zz' })).status).toBe(400);
  });
});

describe('connect from native Google sign-in', () => {
  const PATH = '/v1/calendar/connect/native';
  const BODY = { code: 'auth-code', timeZone: 'Asia/Manila' };
  const reply = (patch: Record<string, unknown> = {}) =>
    json(200, {
      access_token: ACCESS,
      refresh_token: REFRESH,
      id_token: idToken(EMAIL),
      scope: `openid email https://www.googleapis.com/auth/calendar.app.created`,
      ...patch,
    });
  const exchange =
    (patch: Record<string, unknown> = {}): Handler =>
    (call) =>
      call.body.includes('grant_type=authorization_code') ? reply(patch) : undefined;
  const createCal: Handler = (call) => (call.url.endsWith('/calendar/v3/calendars') ? json(200, { id: CAL_ID }) : undefined);
  const refreshRevoked: Handler = (call) =>
    call.body.includes('grant_type=refresh_token') ? json(400, { error: 'invalid_grant' }) : undefined;
  const stored = (t: ReturnType<typeof setup>) =>
    decryptCreds(KEY, 'user-alice', t.store.get('google:creds:user-alice')?.value ?? '');

  it('exchanges the code with an empty redirect URI, creates the calendar, and stores ciphertext only', async () => {
    const t = setup([exchange(), createCal]);
    const response = await t.post(PATH, BODY);
    expect(response.status).toBe(200);
    expect((await body(response)).data).toEqual({ connected: true, calendarEmail: EMAIL });
    const sent = new URLSearchParams(t.calls[0]?.body);
    expect(sent.get('code')).toBe('auth-code');
    expect(sent.get('redirect_uri')).toBe('');
    expect(t.store.get('google:creds:user-alice')?.value).not.toContain(REFRESH);
    await expect(stored(t)).resolves.toMatchObject({ calendarId: CAL_ID, refreshToken: REFRESH, calendarEmail: EMAIL });
    expect(JSON.stringify(t.logs.entries)).not.toMatch(/SECRET|alice@gmail|auth-code/);
  });

  it('keeps a working connection on a repeat sign-in without using the code', async () => {
    const t = setup([tokenOk]);
    await seedCreds(t.env);
    expect((await body(await t.post(PATH, BODY))).data).toEqual({ connected: true, calendarEmail: EMAIL });
    expect(t.calls).toHaveLength(1);
    await expect(stored(t)).resolves.toEqual(creds);
  });

  it('replaces a revoked connection and reuses its calendar for the same account', async () => {
    const t = setup([refreshRevoked, exchange()]);
    await seedCreds(t.env, 'user-alice', { ...creds, refreshToken: 'old-refresh' });
    expect((await t.post(PATH, BODY)).status).toBe(200);
    await expect(stored(t)).resolves.toMatchObject({ calendarId: CAL_ID, refreshToken: REFRESH });
  });

  it('creates a new calendar when the revoked connection belonged to another account', async () => {
    const t = setup([refreshRevoked, exchange(), createCal]);
    await seedCreds(t.env, 'user-alice', { ...creds, calendarId: 'other', calendarEmail: 'bob@gmail.com' });
    expect((await t.post(PATH, BODY)).status).toBe(200);
    await expect(stored(t)).resolves.toMatchObject({ calendarId: CAL_ID, calendarEmail: EMAIL });
  });

  it.each([
    ['no refresh token', { refresh_token: undefined }],
    ['the calendar permission was not granted', { scope: 'openid email' }],
  ])('asks to reconnect and stores nothing when %s', async (_name, patch) => {
    const t = setup([exchange(patch)]);
    const response = await t.post(PATH, BODY);
    expect(response.status).toBe(409);
    expect((await body(response)).error?.code).toBe('CALENDAR_RECONNECT_REQUIRED');
    expect(t.store.has('google:creds:user-alice')).toBe(false);
  });

  it('rejects bad input and shares the hourly connect limit', async () => {
    const t = setup([exchange(), createCal, tokenOk]);
    expect((await t.post(PATH, { timeZone: 'UTC' })).status).toBe(400);
    expect((await t.post(PATH, { ...BODY, uid: 'x' })).status).toBe(400);
    for (let i = 0; i < 10; i += 1) expect((await t.post(PATH, BODY)).status).toBe(200);
    expect((await t.post(PATH, BODY)).status).toBe(429);
  });
});

describe('TEST-13 connection, sync, and disconnect', () => {
  it('API-7 reports not connected without creds', async () => {
    const t = setup();
    const response = await t.get('/v1/calendar/connection');
    expect((await body(response)).data).toEqual({ connected: false, calendarEmail: null, needsReconnect: false });
  });

  it('API-7 reports connected after a successful refresh', async () => {
    const t = setup([tokenOk]);
    await seedCreds(t.env);
    const data = (await body(await t.get('/v1/calendar/connection'))).data;
    expect(data).toEqual({ connected: true, calendarEmail: EMAIL, needsReconnect: false });
  });

  it('API-7 maps invalid_grant to needsReconnect and keeps creds', async () => {
    const t = setup([tokenRevoked]);
    await seedCreds(t.env);
    const data = (await body(await t.get('/v1/calendar/connection'))).data;
    expect(data).toEqual({ connected: false, calendarEmail: EMAIL, needsReconnect: true });
    expect(t.store.has('google:creds:user-alice')).toBe(true);
  });

  it('API-7 returns 502 when Google is unreachable', async () => {
    const t = setup([() => new Error('network down')]);
    await seedCreds(t.env);
    const response = await t.get('/v1/calendar/connection');
    expect(response.status).toBe(502);
    expect((await body(response)).error?.code).toBe('CALENDAR_UPSTREAM_ERROR');
  });

  it('API-7 treats creds encrypted for another uid as needing reconnect', async () => {
    const t = setup([tokenOk]);
    await t.env.SYNCORE_KV.put('google:creds:user-alice', await encryptCreds(KEY, 'user-bob', creds));
    const data = (await body(await t.get('/v1/calendar/connection'))).data;
    expect(data.needsReconnect).toBe(true);
  });

  const upsert = {
    taskId: 'task_1',
    action: 'upsert',
    eventId: null,
    title: 'Review for exam',
    notes: 'Chapters 1 to 6',
    dueDate: '2026-12-31',
    dueTime: null,
  };
  const findNone: Handler = (call) =>
    call.method === 'GET' && call.url.includes('/events?') ? json(200, { items: [] }) : undefined;
  const insertOk: Handler = (call) =>
    call.method === 'POST' && call.url.endsWith('/events') ? json(200, { id: 'event12345' }) : undefined;

  it('API-8 inserts an all-day event with an exclusive next-day end in the stored calendar', async () => {
    const t = setup([tokenOk, findNone, insertOk]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/sync', upsert);
    expect(response.status).toBe(200);
    expect((await body(response)).data).toEqual({ eventId: 'event12345', calendarId: CAL_ID });
    const find = t.calls.find((call) => call.method === 'GET');
    expect(find?.url).toContain(`/calendars/${encodeURIComponent(CAL_ID)}/events?`);
    expect(find?.url).toContain('privateExtendedProperty=syncoreTaskId%3Dtask_1');
    const insert = JSON.parse(t.calls.find((call) => call.method === 'POST' && call.url.endsWith('/events'))?.body ?? '{}');
    expect(insert).toEqual({
      summary: 'Review for exam',
      description: 'Chapters 1 to 6\n\nManaged by Syncore',
      start: { date: '2026-12-31' },
      end: { date: '2027-01-01' },
      extendedProperties: { private: { syncoreTaskId: 'task_1' } },
    });
    expect(insert.reminders).toBeUndefined();
  });

  it('API-8 sends a timed event with the given start and end', async () => {
    const t = setup([tokenOk, findNone, insertOk]);
    await seedCreds(t.env);
    const timed = {
      ...upsert,
      notes: '',
      dueTime: '09:00',
      startIso: '2026-12-31T01:00:00.000Z',
      endIso: '2026-12-31T01:30:00.000Z',
    };
    expect((await t.post('/v1/calendar/sync', timed)).status).toBe(200);
    const insert = JSON.parse(t.calls.find((call) => call.method === 'POST' && call.url.endsWith('/events'))?.body ?? '{}');
    expect(insert.start).toEqual({ dateTime: '2026-12-31T01:00:00.000Z' });
    expect(insert.end).toEqual({ dateTime: '2026-12-31T01:30:00.000Z' });
    expect(insert.description).toBe('Managed by Syncore');
  });

  it('API-8 patches the stored eventId first', async () => {
    const t = setup([
      tokenOk,
      (call) => (call.method === 'PATCH' ? json(200, { id: 'event12345' }) : undefined),
    ]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/sync', { ...upsert, eventId: 'event12345' });
    expect((await body(response)).data.eventId).toBe('event12345');
    expect(t.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/events'))).toHaveLength(0);
  });

  it('API-8 adopts an existing event by syncoreTaskId when the stored event is gone (no duplicate)', async () => {
    const t = setup([
      tokenOk,
      (call) => (call.method === 'PATCH' && call.url.endsWith('/gone12345') ? json(404) : undefined),
      (call) => (call.method === 'GET' ? json(200, { items: [{ id: 'found12345' }] }) : undefined),
      (call) => (call.method === 'PATCH' && call.url.endsWith('/found12345') ? json(200, { id: 'found12345' }) : undefined),
    ]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/sync', { ...upsert, eventId: 'gone12345' });
    expect((await body(response)).data.eventId).toBe('found12345');
    expect(t.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/events'))).toHaveLength(0);
  });

  it('API-8 rejects calendarId, timeZone, bad ids, and missing timed fields', async () => {
    const t = setup([tokenOk]);
    await seedCreds(t.env);
    const bad = [
      { ...upsert, calendarId: 'primary' },
      { ...upsert, timeZone: 'UTC' },
      { ...upsert, taskId: 'bad/id' },
      { ...upsert, eventId: 'x' },
      { ...upsert, dueTime: '09:00' },
      { ...upsert, dueTime: '09:00', startIso: '2026-12-31T01:00:00Z', endIso: '2027-01-02T01:00:00Z' },
      { ...upsert, dueDate: '2026-02-30' },
      { taskId: 'task_1', action: 'delete', eventId: 'event12345', title: 'x' },
    ];
    for (const item of bad) expect((await t.post('/v1/calendar/sync', item)).status).toBe(400);
    expect(t.calls).toHaveLength(0);
  });

  it('API-8 returns 409 when not connected and when reconnect is required', async () => {
    const none = setup();
    const notConnected = await none.post('/v1/calendar/sync', upsert);
    expect(notConnected.status).toBe(409);
    expect((await body(notConnected)).error?.code).toBe('CALENDAR_NOT_CONNECTED');
    const revoked = setup([tokenRevoked]);
    await seedCreds(revoked.env);
    const reconnect = await revoked.post('/v1/calendar/sync', upsert);
    expect(reconnect.status).toBe(409);
    expect((await body(reconnect)).error?.code).toBe('CALENDAR_RECONNECT_REQUIRED');
  });

  it('API-8 reports not connected (not unconfigured) when there are no creds', async () => {
    const t = setup([], { GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined });
    const response = await t.post('/v1/calendar/sync', upsert);
    expect(response.status).toBe(409);
    expect((await body(response)).error?.code).toBe('CALENDAR_NOT_CONNECTED');
  });

  it('API-8 maps Google 5xx to 502', async () => {
    const t = setup([tokenOk, (call) => (call.url.includes('/events') ? json(503) : undefined)]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/sync', upsert);
    expect(response.status).toBe(502);
    expect((await body(response)).error?.code).toBe('CALENDAR_UPSTREAM_ERROR');
  });

  it.each([200, 204, 404, 410])('API-8 delete treats Google %s as success', async (status) => {
    const t = setup([tokenOk, (call) => (call.method === 'DELETE' ? new Response(null, { status }) : undefined)]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/sync', { taskId: 'task_1', action: 'delete', eventId: 'event12345' });
    expect(response.status).toBe(200);
    expect((await body(response)).data).toEqual({ deleted: true });
  });

  it('API-8 delete without eventId removes events found by syncoreTaskId', async () => {
    const t = setup([
      tokenOk,
      (call) => (call.method === 'GET' ? json(200, { items: [{ id: 'orphan12345' }] }) : undefined),
      (call) => (call.method === 'DELETE' ? new Response(null, { status: 204 }) : undefined),
    ]);
    await seedCreds(t.env);
    expect((await t.post('/v1/calendar/sync', { taskId: 'task_1', action: 'delete', eventId: null })).status).toBe(200);
    expect(t.calls.some((call) => call.method === 'DELETE' && call.url.endsWith('/orphan12345'))).toBe(true);
  });

  it('API-8 delete failure returns 502 so the app keeps the task', async () => {
    const t = setup([tokenOk, (call) => (call.method === 'DELETE' ? json(500) : undefined)]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/sync', { taskId: 'task_1', action: 'delete', eventId: 'event12345' });
    expect(response.status).toBe(502);
  });

  it('API-9 Settings disconnect revokes and deletes creds but keeps the calendar', async () => {
    const t = setup([revokeOk]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/disconnect', { deleteCalendar: false });
    expect((await body(response)).data).toEqual({ connected: false, calendarDeleted: false });
    expect(t.store.has('google:creds:user-alice')).toBe(false);
    expect(t.calls.some((call) => call.method === 'DELETE')).toBe(false);
    expect(t.calls.some((call) => call.url.includes('/revoke'))).toBe(true);
  });

  it('API-9 account cleanup deletes the calendar first, then revokes and deletes creds', async () => {
    const t = setup([tokenOk, (call) => (call.method === 'DELETE' ? new Response(null, { status: 204 }) : undefined), revokeOk]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/disconnect', { deleteCalendar: true });
    expect((await body(response)).data).toEqual({ connected: false, calendarDeleted: true });
    const order = t.calls.map((call) => (call.method === 'DELETE' ? 'deleteCalendar' : call.url.includes('/revoke') ? 'revoke' : 'token'));
    expect(order).toEqual(['token', 'deleteCalendar', 'revoke']);
    expect(t.calls.find((call) => call.method === 'DELETE')?.url).toBe(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CAL_ID)}`,
    );
    expect(t.store.has('google:creds:user-alice')).toBe(false);
  });

  it('API-9 keeps creds and returns 502 when calendar deletion fails', async () => {
    const t = setup([tokenOk, (call) => (call.method === 'DELETE' ? json(500) : undefined)]);
    await seedCreds(t.env);
    const response = await t.post('/v1/calendar/disconnect', { deleteCalendar: true });
    expect(response.status).toBe(502);
    expect(t.store.has('google:creds:user-alice')).toBe(true);
  });

  it('API-9 without creds reports already disconnected', async () => {
    const t = setup();
    const response = await t.post('/v1/calendar/disconnect', { deleteCalendar: true });
    expect((await body(response)).data).toEqual({ connected: false, calendarDeleted: false });
    expect(t.calls).toHaveLength(0);
  });

  it('API-9 revoke failure still disconnects and logs no token', async () => {
    const t = setup([(call) => (call.url.includes('/revoke') ? json(500) : undefined)]);
    await seedCreds(t.env);
    expect((await t.post('/v1/calendar/disconnect', { deleteCalendar: false })).status).toBe(200);
    expect(t.logs.entries.some((entry) => entry.event === 'revoke_failed')).toBe(true);
    expect(JSON.stringify(t.logs.entries)).not.toContain(REFRESH);
  });
});
