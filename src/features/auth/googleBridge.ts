import { AppState, Linking } from 'react-native';

import { config } from '@/lib/config';
import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';

interface StartEnvelope {
  success?: boolean;
  data?: { url?: unknown; state?: unknown };
  error?: { code?: unknown };
}

interface StatusEnvelope {
  success?: boolean;
  data?: { status?: unknown; idToken?: unknown; reason?: unknown };
}

export const POLL_INTERVAL_MS = 1500;
export const POLL_LIMIT_MS = 120_000;
export const REQUEST_TIMEOUT_MS = 10_000;

const STATE_RE = /^[0-9a-f]{64}$/;
const GOOGLE_AUTH_URL_PREFIX = 'https://accounts.google.com/';

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export function unavailable(): AppError {
  return new AppError('GOOGLE_UNAVAILABLE', copy.auth.signIn.googleUnavailable, false);
}

export function cancelled(): AppError {
  return new AppError('GOOGLE_CANCELLED', '', false);
}

function timedOut(): AppError {
  return new AppError('CLIENT_TIMEOUT', copy.auth.signIn.googleTimeout, true);
}

// Settles on time even when the work never does, so no sign-in step can hold the spinner.
export async function withDeadline<T>(work: Promise<T>, ms: number, signal?: AbortSignal): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort = () => {};
  const stop = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(cancelled());
    timer = setTimeout(() => reject(timedOut()), ms);
  });
  signal?.addEventListener('abort', onAbort);
  if (signal?.aborted) onAbort();
  try {
    return await Promise.race([stop, work]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// React Native on Android sets no HTTP timeout, so a request stalled in the background would otherwise wait forever.
async function request(
  path: string,
  method: 'GET' | 'POST',
  fetchImpl: typeof fetch,
  signal?: AbortSignal,
): Promise<{ ok: boolean; json: unknown }> {
  const controller = new AbortController();
  const send = async () => {
    const response = await fetchImpl(`${config.workerUrl}${path}`, { method, signal: controller.signal });
    return { ok: response.ok, json: await readJson(response) };
  };
  try {
    return await withDeadline(send(), REQUEST_TIMEOUT_MS, signal);
  } catch (error) {
    controller.abort();
    if (error instanceof AppError) throw error;
    throw new AppError('OFFLINE', copy.errors.offlineForm, true);
  }
}

export async function startGoogleBridge(
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<{ url: string; state: string }> {
  const response = await request('/v1/auth/google/start', 'POST', fetchImpl, signal);
  const json = response.json as StartEnvelope | null;
  if (!response.ok) {
    if (json?.error?.code === 'GOOGLE_AUTH_NOT_CONFIGURED') {
      throw new AppError('GOOGLE_UNAVAILABLE', copy.auth.signIn.googleNotSetUp, false);
    }
    throw unavailable();
  }
  const url = json?.data?.url;
  const state = json?.data?.state;
  if (
    typeof url !== 'string' ||
    !url.startsWith(GOOGLE_AUTH_URL_PREFIX) ||
    typeof state !== 'string' ||
    !STATE_RE.test(state)
  ) {
    throw unavailable();
  }
  return { url, state };
}

export interface PollGoogleBridgeOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export async function pollGoogleBridge(state: string, options: PollGoogleBridgeOptions = {}): Promise<string> {
  const { fetchImpl = fetch, signal } = options;
  const startedAt = Date.now();
  let resumed = false;
  let wake = () => {};
  const subscription = AppState.addEventListener('change', (next) => {
    if (next !== 'active') return;
    resumed = true;
    wake();
  });
  const onAbort = () => wake();
  signal?.addEventListener('abort', onAbort);

  try {
    for (;;) {
      if (signal?.aborted) throw cancelled();
      resumed = false;
      let failure = timedOut();
      try {
        const response = await request(
          `/v1/auth/google/status?state=${encodeURIComponent(state)}`,
          'GET',
          fetchImpl,
          signal,
        );
        const json = response.json as StatusEnvelope | null;
        if (!response.ok || !json?.success) throw unavailable();

        const status = json.data?.status;
        if (status === 'complete') {
          if (typeof json.data?.idToken === 'string' && json.data.idToken.length > 0) return json.data.idToken;
          throw unavailable();
        }
        if (status === 'error' && json.data?.reason === 'cancelled') throw cancelled();
        if (status !== 'pending') throw unavailable();
      } catch (error) {
        // A dropped or stalled poll is retried until the limit; Android can cut the network in the background.
        if (!(error instanceof AppError) || !error.retryable) throw error;
        failure = error;
      }

      // Checked after the poll, so a sign-in finished during a long stay in the browser still counts.
      const remaining = POLL_LIMIT_MS - (Date.now() - startedAt);
      if (remaining <= 0) throw failure;
      if (resumed || signal?.aborted) continue;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, Math.min(POLL_INTERVAL_MS, remaining));
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
  } finally {
    subscription.remove();
    signal?.removeEventListener('abort', onAbort);
  }
}

// The whole browser round trip: start, open Google in the system browser, and wait for the ID token.
export async function getGoogleIdToken(signal: AbortSignal): Promise<string> {
  const { url, state } = await startGoogleBridge(fetch, signal);
  try {
    await withDeadline(Linking.openURL(url), REQUEST_TIMEOUT_MS, signal);
  } catch (error) {
    throw error instanceof AppError ? error : unavailable();
  }
  return pollGoogleBridge(state, { signal });
}
