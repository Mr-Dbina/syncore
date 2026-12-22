import { AppState, type AppStateStatus } from 'react-native';

import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';

import {
  POLL_INTERVAL_MS,
  POLL_LIMIT_MS,
  pollGoogleBridge,
  REQUEST_TIMEOUT_MS,
  startGoogleBridge,
} from '../googleBridge';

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
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://worker.test/v1/auth/google/start',
      expect.objectContaining({ method: 'POST' }),
    );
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
  let onAppState: (state: AppStateStatus) => void;
  const remove = jest.fn();
  const pending = () => status({ status: 'pending' });
  const hang = () => new Promise<Response>(() => {});

  beforeEach(() => {
    jest.useFakeTimers();
    remove.mockClear();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      onAppState = listener;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('polls pending until complete and returns the idToken', async () => {
    const fetchImpl = fetchSequence(pending(), pending(), status({ status: 'complete', idToken: 'id-token' }));
    const result = pollGoogleBridge(STATE, { fetchImpl });
    await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    await expect(result).resolves.toBe('id-token');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl).toHaveBeenCalledWith(
      `http://worker.test/v1/auth/google/status?state=${STATE}`,
      expect.objectContaining({ method: 'GET' }),
    );
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('polls at once when the app becomes active', async () => {
    const fetchImpl = fetchSequence(pending(), status({ status: 'complete', idToken: 'id-token' }));
    const result = pollGoogleBridge(STATE, { fetchImpl });
    await jest.advanceTimersByTimeAsync(0);
    onAppState('background');
    await jest.advanceTimersByTimeAsync(0);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    onAppState('active');
    await jest.advanceTimersByTimeAsync(0);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await expect(result).resolves.toBe('id-token');
  });

  it('polls again without waiting when the app becomes active during a request', async () => {
    let answer!: (response: Response) => void;
    const fetchImpl = jest
      .fn()
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)))
      .mockResolvedValueOnce(status({ status: 'complete', idToken: 'id-token' }));
    const result = pollGoogleBridge(STATE, { fetchImpl });
    onAppState('active');
    answer(pending());
    await jest.advanceTimersByTimeAsync(0);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await expect(result).resolves.toBe('id-token');
  });

  it('aborts a stalled request and polls again', async () => {
    const fetchImpl = jest
      .fn()
      .mockReturnValueOnce(hang())
      .mockResolvedValueOnce(status({ status: 'complete', idToken: 'id-token' }));
    const result = pollGoogleBridge(STATE, { fetchImpl });
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + POLL_INTERVAL_MS);
    await expect(result).resolves.toBe('id-token');
    expect(fetchImpl.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('retries a dropped request', async () => {
    const fetchImpl = fetchSequence(new TypeError('offline'), status({ status: 'complete', idToken: 'id-token' }));
    const result = pollGoogleBridge(STATE, { fetchImpl });
    await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    await expect(result).resolves.toBe('id-token');
  });

  it('maps cancelled error to GOOGLE_CANCELLED', async () => {
    const fetchImpl = fetchSequence(status({ status: 'error', reason: 'cancelled' }));
    await expectCode(pollGoogleBridge(STATE, { fetchImpl }), 'GOOGLE_CANCELLED');
  });

  it('maps other errors, expired, and unknown status to GOOGLE_UNAVAILABLE', async () => {
    for (const data of [{ status: 'error', reason: 'exchange_failed' }, { status: 'expired' }, { status: 'weird' }]) {
      await expectCode(pollGoogleBridge(STATE, { fetchImpl: fetchSequence(status(data)) }), 'GOOGLE_UNAVAILABLE');
    }
  });

  it('rejects complete without an idToken', async () => {
    await expectCode(
      pollGoogleBridge(STATE, { fetchImpl: fetchSequence(status({ status: 'complete' })) }),
      'GOOGLE_UNAVAILABLE',
    );
  });

  it.each([
    ['pending', async () => pending(), 'CLIENT_TIMEOUT'],
    ['stalled', hang, 'CLIENT_TIMEOUT'],
    ['offline', () => Promise.reject(new TypeError('offline')), 'OFFLINE'],
  ])('stops at the time limit while %s', async (_name, respond, code) => {
    const result = expectCode(pollGoogleBridge(STATE, { fetchImpl: jest.fn(respond) }), code);
    await jest.advanceTimersByTimeAsync(POLL_LIMIT_MS + REQUEST_TIMEOUT_MS + POLL_INTERVAL_MS);
    await result;
    expect(remove).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('accepts a sign-in that finished while the app was in the background past the limit', async () => {
    const fetchImpl = fetchSequence(pending(), status({ status: 'complete', idToken: 'id-token' }));
    const result = pollGoogleBridge(STATE, { fetchImpl });
    await jest.advanceTimersByTimeAsync(0);
    // Android pauses JS timers in the background, so only the clock moves.
    jest.setSystemTime(Date.now() + POLL_LIMIT_MS + 1000);
    onAppState('active');
    await expect(result).resolves.toBe('id-token');
  });

  it('stops at once when cancelled during a wait or a stalled request', async () => {
    for (const respond of [async () => pending(), hang]) {
      const controller = new AbortController();
      const fetchImpl = jest.fn(respond);
      const result = expectCode(pollGoogleBridge(STATE, { fetchImpl, signal: controller.signal }), 'GOOGLE_CANCELLED');
      await jest.advanceTimersByTimeAsync(0);
      controller.abort();
      await result;
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
    }
  });
});
