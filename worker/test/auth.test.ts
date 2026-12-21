import { describe, expect, it } from 'vitest';

import { createApp } from '../src/index';
import { captureLogs, fetchQueue, groqReply, makeEnv, makeSigner, NOW, NOW_S, PROJECT_ID, task, validQuestions } from './helpers';

const signer = await makeSigner();

async function callQuestions(authorization: string | undefined, envOverrides = {}) {
  const fetchMock = fetchQueue([groqReply(validQuestions)]);
  const app = createApp({ fetchImpl: fetchMock.impl, jwks: signer.jwks, now: () => NOW, log: () => {} });
  const { env } = makeEnv(envOverrides);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authorization !== undefined) headers.Authorization = authorization;
  const response = await app.request('/v1/ai/questions', { method: 'POST', headers, body: JSON.stringify({ task }) }, env);
  return { response, fetchMock };
}

describe('TEST-16 Firebase ID token verification', () => {
  const tamper = (token: string) => {
    const [head, body, sig] = token.split('.');
    return `${head}.${body}.${sig!.slice(0, -4)}AAAA`;
  };

  const cases: [string, () => Promise<string | undefined>][] = [
    ['missing header', async () => undefined],
    ['malformed header', async () => 'Token abc'],
    ['tampered signature', async () => `Bearer ${tamper(await signer.sign())}`],
    ['expired', async () => `Bearer ${await signer.sign({ iat: NOW_S - 7200, exp: NOW_S - 3600 })}`],
    ['wrong issuer', async () => `Bearer ${await signer.sign({ iss: 'https://securetoken.google.com/other' })}`],
    ['wrong audience', async () => `Bearer ${await signer.sign({ aud: 'other-project' })}`],
    ['empty sub', async () => `Bearer ${await signer.sign({ sub: '' })}`],
    ['sub over 128 chars', async () => `Bearer ${await signer.sign({ sub: 'x'.repeat(129) })}`],
    ['iat far in the future', async () => `Bearer ${await signer.sign({ iat: NOW_S + 3600, exp: NOW_S + 7200 })}`],
    ['unknown key id', async () => `Bearer ${await signer.sign({}, { kid: 'other-kid' })}`],
  ];

  it.each(cases)('rejects %s with 401 and makes no Groq call', async (_name, header) => {
    const { response, fetchMock } = await callQuestions(await header());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'Sign in again to continue.' },
    });
    expect(fetchMock.calls).toHaveLength(0);
  });

  it('accepts a valid token', async () => {
    const { response, fetchMock } = await callQuestions(`Bearer ${await signer.sign()}`);
    expect(response.status).toBe(200);
    expect(fetchMock.calls).toHaveLength(1);
  });

  it('fails closed with 500 when FIREBASE_PROJECT_ID is not configured', async () => {
    const { response, fetchMock } = await callQuestions(`Bearer ${await signer.sign()}`, {
      FIREBASE_PROJECT_ID: undefined,
    });
    expect(response.status).toBe(500);
    expect(fetchMock.calls).toHaveLength(0);
  });

  it('keeps /health public and sets no-store', async () => {
    const app = createApp({ jwks: signer.jwks, log: () => {} });
    const { env } = makeEnv();
    const response = await app.request('/health', {}, env);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('logs one redacted line per request with a uid hash, never the uid or token', async () => {
    const logs = captureLogs();
    const app = createApp({ fetchImpl: fetchQueue([groqReply(validQuestions)]).impl, jwks: signer.jwks, now: () => NOW, log: logs.log });
    const { env } = makeEnv();
    const token = await signer.sign();
    await app.request(
      '/v1/ai/questions',
      { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ task }) },
      env,
    );
    const line = JSON.stringify(logs.entries);
    expect(logs.entries).toHaveLength(1);
    expect(logs.entries[0]).toMatchObject({ method: 'POST', path: '/v1/ai/questions', status: 200 });
    expect(logs.entries[0]!.uidHash).toMatch(/^[0-9a-f]{12}$/);
    expect(line).not.toContain('user-alice');
    expect(line).not.toContain(token);
    expect(line).not.toContain(task.title);
    expect(line).not.toContain(PROJECT_ID);
  });
});
