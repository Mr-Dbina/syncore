import { Hono } from 'hono';

import {
  buildGoogleAuthUrl,
  CALLBACK_HTML,
  COMPLETE_TTL,
  deleteState,
  exchangeGoogleCode,
  googleAuthConfigured,
  htmlPage,
  randomState,
  readState,
  storePendingState,
  writeState,
  type GoogleAuthEnv,
} from './googleAuth';

export interface Env extends GoogleAuthEnv {
  GROQ_MODEL: string;
  AI_DAILY_LIMIT: string;
  CONNECT_HOURLY_LIMIT: string;
}

export interface AppOptions {
  fetchImpl?: typeof fetch;
}

const CSP = "default-src 'none'; style-src 'unsafe-inline'";

function envelope(data: unknown) {
  return { success: true, data, error: null };
}

function failure(code: string, message: string) {
  return { success: false, data: null, error: { code, message } };
}

export function createApp(options: AppOptions = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const app = new Hono<{ Bindings: Env }>();

  app.use('*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });

  app.get('/health', (c) =>
    c.json({
      success: true,
      data: { status: 'ok', version: '0.1.0' },
      error: null,
    }),
  );

  app.post('/v1/auth/google/start', async (c) => {
    const env = c.env;
    if (!googleAuthConfigured(env)) {
      return c.json(failure('GOOGLE_AUTH_NOT_CONFIGURED', 'Google sign-in is not configured.'), 503);
    }
    const state = randomState();
    await storePendingState(env, state);
    return c.json(envelope({ url: buildGoogleAuthUrl(env, state), state }));
  });

  app.get('/oauth/google-auth/callback', async (c) => {
    const env = c.env;
    const state = c.req.query('state') ?? '';
    const record = await readState(env, state);
    if (!record) {
      return c.html(CALLBACK_HTML.expired, 400, { 'Content-Security-Policy': CSP });
    }
    if (record.status !== 'pending') {
      return c.html(htmlPage('This link was already used.', 'Return to the Syncore app.'), 400, {
        'Content-Security-Policy': CSP,
      });
    }
    const oauthError = c.req.query('error');
    if (oauthError) {
      const error = oauthError === 'access_denied' ? 'cancelled' : 'failed';
      await writeState(env, state, { status: 'error', error }, COMPLETE_TTL);
      return c.html(error === 'cancelled' ? CALLBACK_HTML.cancelled : CALLBACK_HTML.failed, 200, {
        'Content-Security-Policy': CSP,
      });
    }
    const code = c.req.query('code');
    if (!code) {
      await writeState(env, state, { status: 'error', error: 'failed' }, COMPLETE_TTL);
      return c.html(CALLBACK_HTML.failed, 400, { 'Content-Security-Policy': CSP });
    }
    let idToken: string | null = null;
    try {
      idToken = await exchangeGoogleCode(env, code, fetchImpl);
    } catch {
      idToken = null;
    }
    if (!idToken) {
      await writeState(env, state, { status: 'error', error: 'failed' }, COMPLETE_TTL);
      return c.html(CALLBACK_HTML.failed, 502, { 'Content-Security-Policy': CSP });
    }
    await writeState(env, state, { status: 'complete', idToken }, COMPLETE_TTL);
    return c.html(CALLBACK_HTML.success, 200, { 'Content-Security-Policy': CSP });
  });

  app.get('/v1/auth/google/status', async (c) => {
    const env = c.env;
    const state = c.req.query('state') ?? '';
    const record = await readState(env, state);
    if (!record) return c.json(envelope({ status: 'expired' }));
    if (record.status === 'pending') return c.json(envelope({ status: 'pending' }));
    await deleteState(env, state);
    if (record.status === 'complete' && record.idToken) {
      return c.json(envelope({ status: 'complete', idToken: record.idToken }));
    }
    return c.json(envelope({ status: 'error', reason: record.error ?? 'failed' }));
  });

  return app;
}

const app = createApp();

export default app;
