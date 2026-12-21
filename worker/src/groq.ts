import type { z } from 'zod';

import { ApiError, MESSAGES } from './http';

export const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 2;

export interface GroqConfig {
  apiKey: string | undefined;
  model: string;
  fetchImpl: typeof fetch;
  timeoutMs?: number;
}

class RetryableFailure extends Error {}

function unavailable(): ApiError {
  return new ApiError(502, 'AI_UNAVAILABLE', MESSAGES.AI_UNAVAILABLE);
}

async function attempt<T>(
  config: GroqConfig,
  system: string,
  user: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs ?? GROQ_TIMEOUT_MS);
  let response: Response;
  try {
    response = await config.fetchImpl(GROQ_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.3,
        max_completion_tokens: 900,
        // Keeps gpt-oss reasoning short so the JSON answer fits the token budget and the 8 s timeout.
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
      }),
    });
  } catch {
    throw new RetryableFailure('network');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    const header = Number(response.headers.get('retry-after'));
    const retryAfter = Number.isFinite(header) && header > 0 ? Math.ceil(header) : 30;
    throw new ApiError(429, 'AI_BUSY', MESSAGES.AI_BUSY, { headers: { 'Retry-After': String(retryAfter) } });
  }
  if (response.status >= 500) throw new RetryableFailure('upstream_5xx');
  if (!response.ok) throw unavailable();

  let content: unknown;
  try {
    const json = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    content = JSON.parse(String(json.choices?.[0]?.message?.content ?? ''));
  } catch {
    throw new RetryableFailure('invalid_json');
  }
  const parsed = schema.safeParse(content);
  if (!parsed.success) throw new RetryableFailure('invalid_schema');
  return parsed.data;
}

// One retry for network errors, 5xx, invalid JSON, or schema failures; none for 429 (Doc 2 3.5).
export async function groqJson<T>(config: GroqConfig, system: string, user: string, schema: z.ZodType<T>): Promise<T> {
  if (!config.apiKey) throw unavailable();
  for (let index = 0; index < MAX_ATTEMPTS; index += 1) {
    try {
      return await attempt(config, system, user, schema);
    } catch (error) {
      if (!(error instanceof RetryableFailure)) throw error;
    }
  }
  throw unavailable();
}
