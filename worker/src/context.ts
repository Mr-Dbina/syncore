import type { Context, Hono } from 'hono';
import type { JWTVerifyGetKey } from 'jose';

import type { GoogleAuthEnv } from './googleAuth';
import { validationError } from './http';

export interface Env extends GoogleAuthEnv {
  GROQ_MODEL: string;
  AI_DAILY_LIMIT: string;
  CONNECT_HOURLY_LIMIT: string;
  GROQ_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  TOKEN_ENCRYPTION_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { requestId: string; uid: string; uidHash: string | null; errorCode: string | null };
}

export type AppContext = Context<AppEnv>;
export type App = Hono<AppEnv>;

export interface LogEntry {
  level: 'info' | 'warn';
  requestId: string;
  method?: string;
  path?: string;
  status?: number;
  durationMs?: number;
  uidHash?: string | null;
  errorCode?: string | null;
  event?: string;
}

export interface Deps {
  fetchImpl: typeof fetch;
  jwks: () => JWTVerifyGetKey;
  now: () => number;
  log: (entry: LogEntry) => void;
}

// Parses JSON and validates it; schema failures become 400 VALIDATION_ERROR without echoing values.
export async function readBody<T>(
  c: AppContext,
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; code: string }[] } } },
): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw validationError([{ path: [], code: 'invalid_json' }]);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw validationError(parsed.error.issues);
  return parsed.data;
}
