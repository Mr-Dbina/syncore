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

const STATE_RE = /^[0-9a-f]{64}$/;
const GOOGLE_AUTH_URL_PREFIX = 'https://accounts.google.com/';

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function unavailable(): AppError {
  return new AppError('GOOGLE_UNAVAILABLE', copy.auth.signIn.googleUnavailable, false);
}

export async function startGoogleBridge(fetchImpl: typeof fetch = fetch): Promise<{ url: string; state: string }> {
  let response: Response;
  try {
    response = await fetchImpl(`${config.workerUrl}/v1/auth/google/start`, { method: 'POST' });
  } catch {
    throw new AppError('OFFLINE', copy.errors.offlineForm, true);
  }
  const json = (await readJson(response)) as StartEnvelope | null;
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
  intervalMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  isCancelled?: () => boolean;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function pollGoogleBridge(state: string, options: PollGoogleBridgeOptions = {}): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const intervalMs = options.intervalMs ?? 2000;
  const timeoutMs = options.timeoutMs ?? 300000;
  const sleep = options.sleep ?? wait;
  const now = options.now ?? Date.now;
  const isCancelled = options.isCancelled ?? (() => false);
  const startedAt = now();

  for (;;) {
    if (isCancelled()) throw new AppError('GOOGLE_CANCELLED', '', false);
    if (now() - startedAt >= timeoutMs) throw unavailable();

    let response: Response;
    try {
      response = await fetchImpl(`${config.workerUrl}/v1/auth/google/status?state=${encodeURIComponent(state)}`, {
        method: 'GET',
      });
    } catch {
      throw new AppError('OFFLINE', copy.errors.offlineForm, true);
    }
    const json = (await readJson(response)) as StatusEnvelope | null;
    if (!response.ok || !json?.success) throw unavailable();

    const status = json.data?.status;
    if (status === 'complete') {
      if (typeof json.data?.idToken === 'string' && json.data.idToken.length > 0) return json.data.idToken;
      throw unavailable();
    }
    if (status === 'error') {
      if (json.data?.reason === 'cancelled') throw new AppError('GOOGLE_CANCELLED', '', false);
      throw unavailable();
    }
    if (status === 'expired') throw unavailable();
    if (status !== 'pending') throw unavailable();

    const remaining = timeoutMs - (now() - startedAt);
    await sleep(Math.max(0, Math.min(intervalMs, remaining)));
  }
}
