export interface GoogleAuthEnv {
  SYNCORE_KV: KVNamespace;
  GOOGLE_AUTH_CLIENT_ID?: string;
  GOOGLE_AUTH_CLIENT_SECRET?: string;
  GOOGLE_AUTH_REDIRECT_URI?: string;
}

interface StoredState {
  status: 'pending' | 'complete' | 'error';
  error?: 'cancelled' | 'failed';
  idToken?: string;
}

export const GOOGLE_AUTH_STATE_TTL = 600;
export const COMPLETE_TTL = 120;
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

function stateKey(state: string): string {
  return `auth:google:${state}`;
}

export function randomState(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}

export function googleAuthConfigured(env: GoogleAuthEnv): boolean {
  return Boolean(env.GOOGLE_AUTH_CLIENT_ID && env.GOOGLE_AUTH_CLIENT_SECRET && env.GOOGLE_AUTH_REDIRECT_URI);
}

export function buildGoogleAuthUrl(env: GoogleAuthEnv, state: string): string {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_AUTH_CLIENT_ID ?? '',
    redirect_uri: env.GOOGLE_AUTH_REDIRECT_URI ?? '',
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function storePendingState(env: GoogleAuthEnv, state: string): Promise<void> {
  const record: StoredState = { status: 'pending' };
  await env.SYNCORE_KV.put(stateKey(state), JSON.stringify(record), { expirationTtl: GOOGLE_AUTH_STATE_TTL });
}

export async function readState(env: GoogleAuthEnv, state: string): Promise<StoredState | null> {
  if (!/^[0-9a-f]{64}$/.test(state)) return null;
  const raw = await env.SYNCORE_KV.get(stateKey(state));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredState;
    return parsed && typeof parsed.status === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeState(env: GoogleAuthEnv, state: string, record: StoredState, ttl: number): Promise<void> {
  await env.SYNCORE_KV.put(stateKey(state), JSON.stringify(record), { expirationTtl: ttl });
}

export async function deleteState(env: GoogleAuthEnv, state: string): Promise<void> {
  await env.SYNCORE_KV.delete(stateKey(state));
}

export async function exchangeGoogleCode(
  env: GoogleAuthEnv,
  code: string,
  fetchImpl: typeof fetch,
): Promise<string | null> {
  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_AUTH_CLIENT_ID ?? '',
    client_secret: env.GOOGLE_AUTH_CLIENT_SECRET ?? '',
    redirect_uri: env.GOOGLE_AUTH_REDIRECT_URI ?? '',
    grant_type: 'authorization_code',
  });
  const response = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as { id_token?: unknown };
  return typeof json.id_token === 'string' && json.id_token.length > 0 ? json.id_token : null;
}

const RETURN_SCRIPT = "window.location.href='syncore://'";
// The hash is the SHA-256 of RETURN_SCRIPT: change both together, or the browser blocks the script.
export const CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-H7WZpj6a93gVAkdI7YApCutzM2r85/1ISa4pqb5OFzk='";

export function htmlPage(title: string, message: string, extra = ''): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:system-ui,sans-serif;background:#FFF9F0;color:#2A1E17;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0"><main style="max-width:22rem;padding:24px;text-align:center"><h1 style="font-size:1.25rem">${title}</h1><p>${message}</p>${extra}</main></body></html>`;
}

// Chrome can block the automatic jump to the app, so the button stays as the fallback.
export const SUCCESS_HTML = htmlPage(
  'Syncore is connected.',
  'Return to the Syncore app.',
  `<a href="syncore://" style="display:inline-block;padding:14px 24px;border-radius:12px;background:#6E533F;color:#FFFFFF;font-weight:600;text-decoration:none">Return to Syncore</a><script>${RETURN_SCRIPT}</script>`,
);

export const CALLBACK_HTML = {
  success: SUCCESS_HTML,
  cancelled: htmlPage('Sign-in cancelled.', 'You can close this page and return to Syncore.'),
  failed: htmlPage('Sign-in failed.', 'Close this page and try again in Syncore.'),
  expired: htmlPage('That link expired.', 'Return to Syncore and try again.'),
};
