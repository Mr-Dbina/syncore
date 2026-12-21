import { config } from './config';
import { copy } from './copy';
import { AppError, toAppError } from './errors';
import { auth } from './firebase';

export const WORKER_TIMEOUT_MS = 20_000;

export interface WorkerRequest {
  method?: 'GET' | 'POST';
  body?: unknown;
  // Caller-owned signal (e.g. wizard close); the client adds its own 20 s timeout on top.
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface Envelope {
  success?: unknown;
  data?: unknown;
  error?: { code?: unknown } | null;
}

// Calls a protected Worker route with the current Firebase ID token and unwraps the {success, data, error} envelope.
export async function callWorker<T>(path: string, request: WorkerRequest = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new AppError('UNAUTHORIZED', 'Session expired. Sign in again.');
  let token: string;
  try {
    token = await user.getIdToken();
  } catch (error) {
    throw toAppError(error);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), request.timeoutMs ?? WORKER_TIMEOUT_MS);
  const forward = () => controller.abort();
  request.signal?.addEventListener('abort', forward);
  if (request.signal?.aborted) controller.abort();

  let response: Response;
  try {
    response = await (request.fetchImpl ?? fetch)(`${config.workerUrl}${path}`, {
      method: request.method ?? 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new AppError('CLIENT_TIMEOUT', 'That took too long. Check your connection and try again.', true);
    }
    throw new AppError('OFFLINE', copy.errors.network, true);
  } finally {
    clearTimeout(timer);
    request.signal?.removeEventListener('abort', forward);
  }

  let json: Envelope | null = null;
  try {
    json = (await response.json()) as Envelope;
  } catch {
    json = null;
  }
  if (!response.ok || json?.success !== true) {
    const code = typeof json?.error?.code === 'string' ? json.error.code : 'INTERNAL_ERROR';
    throw toAppError({ code });
  }
  return json.data as T;
}
