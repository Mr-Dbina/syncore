import { ApiError, MESSAGES } from './http';

// Doc 4 5.2: base64(version 1 byte || iv 12 bytes || ciphertext+tag), AES-256-GCM, AAD bound to uid.
const VERSION = 1;
const IV_BYTES = 12;
const AAD_PREFIX = 'syncore:google-creds:v1:';

export interface GoogleCreds {
  refreshToken: string;
  calendarId: string;
  calendarEmail: string;
  timeZone: string;
  scopes: string;
  connectedAt: string;
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// Fails closed: a missing or wrong-length key is a server error, never a plaintext fallback.
async function importKey(secret: string | undefined): Promise<CryptoKey> {
  let raw: Uint8Array<ArrayBuffer> | null = null;
  try {
    raw = secret ? fromBase64(secret) : null;
  } catch {
    raw = null;
  }
  if (!raw || raw.length !== 32) throw new ApiError(500, 'INTERNAL_ERROR', MESSAGES.INTERNAL_ERROR);
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function aad(uid: string): Uint8Array<ArrayBuffer> {
  // Copied because some TextEncoder typings return a buffer type that WebCrypto options reject.
  return new Uint8Array(new TextEncoder().encode(AAD_PREFIX + uid));
}

export async function encryptCreds(secret: string | undefined, uid: string, creds: GoogleCreds): Promise<string> {
  const key = await importKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plaintext = new TextEncoder().encode(JSON.stringify(creds));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(uid) }, key, plaintext),
  );
  const envelope = new Uint8Array(1 + IV_BYTES + sealed.length);
  envelope[0] = VERSION;
  envelope.set(iv, 1);
  envelope.set(sealed, 1 + IV_BYTES);
  return toBase64(envelope);
}

// Returns null when the blob cannot be opened (tampered, other uid, rotated key): callers treat it as reconnect.
export async function decryptCreds(secret: string | undefined, uid: string, envelope: string): Promise<GoogleCreds | null> {
  const key = await importKey(secret);
  try {
    const bytes = fromBase64(envelope);
    if (bytes[0] !== VERSION || bytes.length <= 1 + IV_BYTES) return null;
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(1, 1 + IV_BYTES), additionalData: aad(uid) },
      key,
      bytes.slice(1 + IV_BYTES),
    );
    const creds = JSON.parse(new TextDecoder().decode(plaintext)) as GoogleCreds;
    return typeof creds.refreshToken === 'string' && typeof creds.calendarId === 'string' ? creds : null;
  } catch {
    return null;
  }
}
