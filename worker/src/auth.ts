import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

import { ApiError, MESSAGES } from './http';

export const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const IAT_SKEW_SECONDS = 300;

let remoteJwks: JWTVerifyGetKey | null = null;

export function firebaseJwks(): JWTVerifyGetKey {
  remoteJwks ??= createRemoteJWKSet(new URL(FIREBASE_JWKS_URL));
  return remoteJwks;
}

function unauthorized(): ApiError {
  return new ApiError(401, 'UNAUTHORIZED', MESSAGES.UNAUTHORIZED);
}

// Verifies a Firebase ID token (Doc 2 3.5) and returns the uid from `sub` only.
export async function verifyFirebaseToken(
  header: string | undefined,
  projectId: string | undefined,
  getKey: JWTVerifyGetKey,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  if (!projectId) throw new ApiError(500, 'INTERNAL_ERROR', MESSAGES.INTERNAL_ERROR);
  const match = /^Bearer ([A-Za-z0-9_\-.]+)$/.exec(header ?? '');
  if (!match?.[1]) throw unauthorized();
  try {
    const { payload } = await jwtVerify(match[1], getKey, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      currentDate: new Date(nowSeconds * 1000),
    });
    if (typeof payload.exp !== 'number') throw unauthorized();
    if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + IAT_SKEW_SECONDS) throw unauthorized();
    const sub = payload.sub;
    if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) throw unauthorized();
    return sub;
  } catch {
    throw unauthorized();
  }
}

export async function hashUid(uid: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 12);
}
