import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { JWTVerifyGetKey } from 'jose';

import { registerAiRoutes } from './ai';
import { firebaseJwks, hashUid, verifyFirebaseToken } from './auth';
import { registerCalendarRoutes } from './calendar';
import type { AppEnv, Deps, LogEntry } from './context';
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
} from './googleAuth';
import { ApiError, MESSAGES, errorBody, ok } from './http';

export type { Env } from './context';

export const VERSION = '0.1.0';
export const BODY_LIMIT_BYTES = 16 * 1024;

export interface AppOptions {
  fetchImpl?: typeof fetch;
  jwks?: JWTVerifyGetKey;
  now?: () => number;
  log?: (entry: LogEntry) => void;
}

const CSP = "default-src 'none'; style-src 'unsafe-inline'";

// Google sign-in bridge runs before the user has a Firebase session (ADR-1 amendment), so it is not behind auth.
const PUBLIC_V1_PREFIX = '/v1/auth/google/';

function defaultLog(entry: LogEntry) {
  const line = JSON.stringify(entry);
  if (entry.level === 'warn') console.warn(line);
  else console.log(line);
}

export function createApp(options: AppOptions = {}) {
  const deps: Deps = {
    fetchImpl: options.fetchImpl ?? ((...args) => fetch(...args)),
    jwks: () => options.jwks ?? firebaseJwks(),
    now: options.now ?? Date.now,
    log: options.log ?? defaultLog,
  };
  const app = new Hono<AppEnv>();

  // Request id, structured log line (no bodies, headers, or task text), and no-store caching.
  app.use('*', async (c, next) => {
    const started = Date.now();
    c.set('requestId', crypto.randomUUID());
    c.set('uidHash', null);
    c.set('errorCode', null);
    await next();
    c.header('Cache-Control', 'no-store');
    deps.log({
      level: 'info',
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Date.now() - started,
      uidHash: c.get('uidHash'),
      errorCode: c.get('errorCode'),
    });
  });

  app.onError((error, c) => {
    const apiError =
      error instanceof ApiError ? error : new ApiError(500, 'INTERNAL_ERROR', MESSAGES.INTERNAL_ERROR);
    c.set('errorCode', apiError.code);
    for (const [name, value] of Object.entries(apiError.headers ?? {})) c.header(name, value);
    return c.json(
      errorBody(apiError.code, apiError.message, apiError.details),
      apiError.status as 400 | 401 | 404 | 409 | 413 | 429 | 500 | 502 | 503,
    );
  });

  app.notFound((c) => {
    c.set('errorCode', 'NOT_FOUND');
    return c.json(errorBody('NOT_FOUND', MESSAGES.NOT_FOUND), 404);
  });

  app.use(
    '/v1/*',
    bodyLimit({
      maxSize: BODY_LIMIT_BYTES,
      onError: () => {
        throw new ApiError(413, 'PAYLOAD_TOO_LARGE', MESSAGES.PAYLOAD_TOO_LARGE);
      },
    }),
  );

  app.use('/v1/*', async (c, next) => {
    if (c.req.path.startsWith(PUBLIC_V1_PREFIX)) return next();
    const uid = await verifyFirebaseToken(
      c.req.header('Authorization'),
      c.env.FIREBASE_PROJECT_ID,
      deps.jwks(),
      Math.floor(deps.now() / 1000),
    );
    c.set('uid', uid);
    c.set('uidHash', await hashUid(uid));
    return next();
  });

  app.get('/health', (c) => c.json(ok({ status: 'ok', version: VERSION })));

  registerAiRoutes(app, deps);
  registerCalendarRoutes(app, deps);

  app.post('/v1/auth/google/start', async (c) => {
    const env = c.env;
    if (!googleAuthConfigured(env)) {
      throw new ApiError(503, 'GOOGLE_AUTH_NOT_CONFIGURED', 'Google sign-in is not configured.');
    }
    const state = randomState();
    await storePendingState(env, state);
    return c.json(ok({ url: buildGoogleAuthUrl(env, state), state }));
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
      idToken = await exchangeGoogleCode(env, code, deps.fetchImpl);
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
    if (!record) return c.json(ok({ status: 'expired' }));
    if (record.status === 'pending') return c.json(ok({ status: 'pending' }));
    await deleteState(env, state);
    if (record.status === 'complete' && record.idToken) {
      return c.json(ok({ status: 'complete', idToken: record.idToken }));
    }
    return c.json(ok({ status: 'error', reason: record.error ?? 'failed' }));
  });

  return app;
}

const app = createApp();

export default app;
