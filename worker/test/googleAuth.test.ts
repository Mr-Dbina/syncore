import { describe, expect, it } from 'vitest';

import { createApp, type Env } from '../src/index';
import { expectReturnsToApp } from './helpers';

function memoryKv() {
  const store = new Map<string, { value: string; ttl?: number }>();
  return {
    store,
    kv: {
      get: async (key: string) => store.get(key)?.value ?? null,
      put: async (key: string, value: string, options?: { expirationTtl?: number }) => {
        store.set(key, { value, ttl: options?.expirationTtl });
      },
      delete: async (key: string) => {
        store.delete(key);
      },
    } as unknown as KVNamespace,
  };
}

function makeEnv(overrides: Partial<Env> = {}) {
  const { kv, store } = memoryKv();
  const env = {
    SYNCORE_KV: kv,
    GROQ_MODEL: 'openai/gpt-oss-20b',
    AI_DAILY_LIMIT: '20',
    CONNECT_HOURLY_LIMIT: '10',
    GOOGLE_AUTH_CLIENT_ID: 'client-id',
    GOOGLE_AUTH_CLIENT_SECRET: 'client-secret',
    GOOGLE_AUTH_REDIRECT_URI: 'https://worker.example/oauth/google-auth/callback',
    ...overrides,
  } as Env;
  return { env, store };
}

async function start(app: ReturnType<typeof createApp>, env: Env) {
  const response = await app.request('/v1/auth/google/start', { method: 'POST' }, env);
  const json = (await response.json()) as { success: boolean; data: { url: string; state: string } };
  return { response, json };
}

describe('Google auth bridge', () => {
  it('refuses to start when Worker Google auth secrets are missing', async () => {
    const app = createApp();
    const { env } = makeEnv({ GOOGLE_AUTH_CLIENT_ID: undefined });
    const response = await app.request('/v1/auth/google/start', { method: 'POST' }, env);
    expect(response.status).toBe(503);
    const json = (await response.json()) as { success: boolean; error: { code: string } };
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('GOOGLE_AUTH_NOT_CONFIGURED');
  });

  it('starts with a 64-hex state, stores pending state, and builds the Google URL', async () => {
    const app = createApp();
    const { env, store } = makeEnv();
    const { response, json } = await start(app, env);
    expect(response.status).toBe(200);
    expect(json.data.state).toMatch(/^[0-9a-f]{64}$/);
    expect(json.data.url).toContain('https://accounts.google.com/o/oauth2/v2/auth?');
    const url = new URL(json.data.url);
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe(json.data.state);
    expect(store.get(`auth:google:${json.data.state}`)?.ttl).toBe(600);
  });

  it('returns pending, then complete with a single-use id token', async () => {
    const fetchMock = (async () =>
      new Response(JSON.stringify({ id_token: 'google-id-token' }), { status: 200 })) as unknown as typeof fetch;
    const app = createApp({ fetchImpl: fetchMock });
    const { env } = makeEnv();
    const { json } = await start(app, env);
    const state = json.data.state;

    const pending = await app.request(`/v1/auth/google/status?state=${state}`, {}, env);
    expect(await pending.json()).toMatchObject({ data: { status: 'pending' } });

    const callback = await app.request(`/oauth/google-auth/callback?code=abc&state=${state}`, {}, env);
    expect(callback.status).toBe(200);
    const page = await callback.text();
    expect(page).not.toContain('google-id-token');
    await expectReturnsToApp(callback, page);

    const complete = await app.request(`/v1/auth/google/status?state=${state}`, {}, env);
    expect(await complete.json()).toEqual({
      success: true,
      data: { status: 'complete', idToken: 'google-id-token' },
      error: null,
    });

    const again = await app.request(`/v1/auth/google/status?state=${state}`, {}, env);
    expect(await again.json()).toMatchObject({ data: { status: 'expired' } });
  });

  it('marks access_denied as cancelled and unknown state as expired', async () => {
    const app = createApp();
    const { env } = makeEnv();
    const { json } = await start(app, env);
    const state = json.data.state;

    const callback = await app.request(`/oauth/google-auth/callback?error=access_denied&state=${state}`, {}, env);
    expect(await callback.text()).not.toContain('<script>');
    const status = await app.request(`/v1/auth/google/status?state=${state}`, {}, env);
    expect(await status.json()).toMatchObject({ data: { status: 'error', reason: 'cancelled' } });

    const unknown = await app.request('/oauth/google-auth/callback?code=abc&state='.padEnd(78, 'a'), {}, env);
    expect(unknown.status).toBe(400);
    const badStatus = await app.request('/v1/auth/google/status?state=not-a-state', {}, env);
    expect(await badStatus.json()).toMatchObject({ data: { status: 'expired' } });
  });

  it('fails closed when the token exchange fails', async () => {
    const fetchMock = (async () => new Response('nope', { status: 400 })) as unknown as typeof fetch;
    const app = createApp({ fetchImpl: fetchMock });
    const { env } = makeEnv();
    const { json } = await start(app, env);
    const state = json.data.state;
    const callback = await app.request(`/oauth/google-auth/callback?code=bad&state=${state}`, {}, env);
    expect(callback.status).toBe(502);
    const status = await app.request(`/v1/auth/google/status?state=${state}`, {}, env);
    expect(await status.json()).toMatchObject({ data: { status: 'error', reason: 'failed' } });
  });
});
