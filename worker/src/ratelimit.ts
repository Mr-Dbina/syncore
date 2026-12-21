import { ApiError } from './http';

interface Counter {
  count: number;
  expiresAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

// Best-effort KV counter (ADR-10). KV failures fail open with a warning; the caller still runs the request.
export async function consumeRateLimit(
  kv: KVNamespace,
  key: string,
  limit: number,
  ttlSeconds: number,
  windowEndsAt: number,
  now: number,
  warn: (message: string) => void,
): Promise<RateLimitResult> {
  const retryAfterSeconds = Math.max(1, Math.ceil((windowEndsAt - now) / 1000));
  let current = 0;
  try {
    const raw = await kv.get(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Counter>;
      current = typeof parsed.count === 'number' ? parsed.count : 0;
    }
  } catch {
    warn('ratelimit_read_failed');
    return { allowed: true, retryAfterSeconds };
  }
  if (current >= limit) return { allowed: false, retryAfterSeconds };
  try {
    const record: Counter = { count: current + 1, expiresAt: now + ttlSeconds * 1000 };
    await kv.put(key, JSON.stringify(record), { expirationTtl: ttlSeconds });
  } catch {
    warn('ratelimit_write_failed');
  }
  return { allowed: true, retryAfterSeconds };
}

export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function utcHour(now: number): string {
  return new Date(now).toISOString().slice(0, 13).replace('T', '-');
}

export function nextUtcMidnight(now: number): number {
  const date = new Date(now);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
}

export function nextUtcHour(now: number): number {
  return Math.floor(now / 3_600_000) * 3_600_000 + 3_600_000;
}

export function parseLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function limitError(code: 'AI_DAILY_LIMIT_REACHED' | 'RATE_LIMITED', message: string, retryAfter: number) {
  return new ApiError(429, code, message, { headers: { 'Retry-After': String(retryAfter) } });
}
