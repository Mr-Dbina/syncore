import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from 'jose';
import { expect } from 'vitest';

import type { LogEntry } from '../src/context';
import type { Env } from '../src/index';

export const PROJECT_ID = 'demo-syncore';
export const NOW = Date.UTC(2026, 11, 22, 10, 0, 0);
export const NOW_S = Math.floor(NOW / 1000);

export function memoryKv(options: { failGet?: boolean; failPut?: boolean } = {}) {
  const store = new Map<string, { value: string; ttl?: number }>();
  const kv = {
    get: async (key: string) => {
      if (options.failGet) throw new Error('kv down');
      return store.get(key)?.value ?? null;
    },
    put: async (key: string, value: string, opts?: { expirationTtl?: number }) => {
      if (options.failPut) throw new Error('kv down');
      store.set(key, { value, ttl: opts?.expirationTtl });
    },
    delete: async (key: string) => {
      store.delete(key);
    },
  } as unknown as KVNamespace;
  return { kv, store };
}

export function makeEnv(overrides: Partial<Env> = {}, kvOptions: { failGet?: boolean; failPut?: boolean } = {}) {
  const { kv, store } = memoryKv(kvOptions);
  const env = {
    SYNCORE_KV: kv,
    GROQ_MODEL: 'openai/gpt-oss-20b',
    AI_DAILY_LIMIT: '20',
    CONNECT_HOURLY_LIMIT: '10',
    GROQ_API_KEY: 'test-groq-key',
    FIREBASE_PROJECT_ID: PROJECT_ID,
    ...overrides,
  } as Env;
  return { env, store };
}

export interface Signer {
  jwks: JWTVerifyGetKey;
  sign: (claims?: Record<string, unknown>, options?: { kid?: string }) => Promise<string>;
}

export async function makeSigner(): Promise<Signer> {
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-kid', alg: 'RS256' };
  const jwks = createLocalJWKSet({ keys: [jwk] });
  const sign = async (claims: Record<string, unknown> = {}, options: { kid?: string } = {}) => {
    const payload = {
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      sub: 'user-alice',
      iat: NOW_S - 60,
      exp: NOW_S + 3600,
      ...claims,
    };
    return new SignJWT(payload).setProtectedHeader({ alg: 'RS256', kid: options.kid ?? 'test-kid' }).sign(privateKey);
  };
  return { jwks, sign };
}

export function captureLogs() {
  const entries: LogEntry[] = [];
  return { entries, log: (entry: LogEntry) => entries.push(entry) };
}

export function groqReply(content: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] }),
    { status, headers: { 'Content-Type': 'application/json', ...headers } },
  );
}

export function fetchQueue(responses: (Response | Error)[]) {
  const calls: { url: string; body: string }[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: String(init?.body ?? '') });
    const next = responses.shift();
    if (!next) throw new Error('unexpected fetch');
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  return { impl, calls };
}

export const validQuestions = {
  questions: [
    { prompt: 'What subject is the exam for?', options: ['Math', 'Science', 'History'] },
    { prompt: 'How many days until the exam?', options: ['1', '2 to 3', 'A week'] },
    { prompt: 'Which topics feel weakest?', options: ['Early chapters', 'Late chapters'] },
    { prompt: 'How do you like to study?', options: ['Notes', 'Practice problems', 'Flashcards', 'Videos'] },
    { prompt: 'How long can you study per day?', options: ['30 min', '1 hour', '2 hours'] },
  ],
};

export const unsortedSubtasks = {
  subtasks: [
    { title: 'Skim key terms', priority: 'low', estimateMinutes: 10 },
    { title: 'Review diagrams', priority: 'high', estimateMinutes: 25 },
    { title: 'Summarize chapter', priority: 'medium', estimateMinutes: 20 },
    { title: 'Practice problems', priority: 'high', estimateMinutes: 30 },
  ],
};

export const task = {
  title: 'Review for exam',
  notes: 'Midterm covers chapters 1 to 6',
  priority: 'high',
  dueDate: '2026-12-28',
  dueTime: '09:00',
};

export const answers = [1, 2, 3, 4, 5].map((n) => ({ questionId: `q${n}`, prompt: `Question ${n}?`, answer: `Answer ${n}` }));

// The success page must open the app by itself, offer a button, and have its script allowed by the CSP.
export async function expectReturnsToApp(response: Response, page: string) {
  const script = /<script>(.*?)<\/script>/s.exec(page)?.[1] ?? '';
  expect(script).toBe("window.location.href='syncore://'");
  expect(page).toMatch(/<a href="syncore:\/\/"[^>]*>Return to Syncore<\/a>/);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
  const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
  expect(response.headers.get('Content-Security-Policy')).toBe(
    `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'`,
  );
}
