import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';

import { pollGoogleBridge, startGoogleBridge } from '../googleBridge';

jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://worker.test' } }));

const STATE = 'a'.repeat(64);

function jsonResponse(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function fetchSequence(...responses: (Response | Error)[]) {
  const fn = jest.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error('unexpected fetch');
    if (next instanceof Error) throw next;
    return next;
  });
  return fn as unknown as jest.Mock & typeof fetch;
}

async function expectCode(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe(code);
}

const status = (data: Record<string, unknown>) => jsonResponse(200, { success: true, data });

describe('startGoogleBridge', () => {
  it('returns url and state from the worker', async () => {
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?x=1';
    const fetchImpl = fetchSequence(jsonResponse(200, { success: true, data: { url, state: STATE } }));
    await expect(startGoogleBridge(fetchImpl)).resolves.toEqual({ url, state: STATE });
    expect(fetchImpl).toHaveBeenCalledWith('http://worker.test/v1/auth/google/start', { method: 'POST' });
  });

  it('maps 503 unconfigured to GOOGLE_UNAVAILABLE', async () => {
    const fetchImpl = fetchSequence(
      jsonResponse(503, { success: false, error: { code: 'GOOGLE_AUTH_NOT_CONFIGURED' } }),
    );
    await expectCode(startGoogleBridge(fetchImpl), 'GOOGLE_UNAVAILABLE');
    await expect(
      startGoogleBridge(
        fetchSequence(jsonResponse(503, { success: false, error: { code: 'GOOGLE_AUTH_NOT_CONFIGURED' } })),
      ),
    ).rejects.toMatchObject({ message: copy.auth.signIn.googleNotSetUp });
  });

  it('rejects non-Google urls and malformed state', async () => {
    await expectCode(
      startGoogleBridge(
        fetchSequence(jsonResponse(200, { success: true, data: { url: 'https://evil.test/', state: STATE } })),
      ),
      'GOOGLE_UNAVAILABLE',
    );
    await expectCode(
      startGoogleBridge(
        fetchSequence(
          jsonResponse(200, { success: true, data: { url: 'https://accounts.google.com/x', state: 'short' } }),
        ),
      ),
      'GOOGLE_UNAVAILABLE',
    );
  });

  it('maps network failure to OFFLINE', async () => {
    await expectCode(startGoogleBridge(fetchSequence(new TypeError('Network request failed'))), 'OFFLINE');
  });
});

describe('pollGoogleBridge', () => {
  const sleep = jest.fn(async () => undefined);

  beforeEach(() => sleep.mockClear());

  it('polls pending until complete and returns the idToken', async () => {
    const fetchImpl = fetchSequence(
      status({ status: 'pending' }),
      status({ status: 'pending' }),
      status({ status: 'complete', idToken: 'id-token' }),
    );
    await expect(pollGoogleBridge(STATE, { fetchImpl, sleep })).resolves.toBe('id-token');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl).toHaveBeenCalledWith(`http://worker.test/v1/auth/google/status?state=${STATE}`, {
      method: 'GET',
    });
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it('maps cancelled error to GOOGLE_CANCELLED', async () => {
    const fetchImpl = fetchSequence(status({ status: 'error', reason: 'cancelled' }));
    await expectCode(pollGoogleBridge(STATE, { fetchImpl, sleep }), 'GOOGLE_CANCELLED');
  });

  it('maps other errors, expired, and unknown status to GOOGLE_UNAVAILABLE', async () => {
    for (const data of [{ status: 'error', reason: 'exchange_failed' }, { status: 'expired' }, { status: 'weird' }]) {
      await expectCode(
        pollGoogleBridge(STATE, { fetchImpl: fetchSequence(status(data)), sleep }),
        'GOOGLE_UNAVAILABLE',
      );
    }
  });

  it('rejects complete without an idToken', async () => {
    await expectCode(
      pollGoogleBridge(STATE, { fetchImpl: fetchSequence(status({ status: 'complete' })), sleep }),
      'GOOGLE_UNAVAILABLE',
    );
  });

  it('maps network failure to OFFLINE', async () => {
    await expectCode(pollGoogleBridge(STATE, { fetchImpl: fetchSequence(new TypeError('offline')), sleep }), 'OFFLINE');
  });

  it('times out after the cap', async () => {
    let clock = 0;
    const fetchImpl = jest.fn(async () => status({ status: 'pending' })) as unknown as typeof fetch;
    const tick = jest.fn(async (ms: number) => {
      clock += ms;
    });
    await expectCode(
      pollGoogleBridge(STATE, { fetchImpl, sleep: tick, now: () => clock, timeoutMs: 5000 }),
      'GOOGLE_UNAVAILABLE',
    );
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(tick).toHaveBeenLastCalledWith(1000);
  });

  it('stops when cancelled before polling', async () => {
    const fetchImpl = fetchSequence();
    await expectCode(pollGoogleBridge(STATE, { fetchImpl, sleep, isCancelled: () => true }), 'GOOGLE_CANCELLED');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
