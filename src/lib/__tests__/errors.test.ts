import { copy } from '../copy';
import { AppError, toAppError } from '../errors';

describe('toAppError', () => {
  it('maps wrong credentials to a generic message that does not reveal account existence', () => {
    for (const code of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found']) {
      const error = toAppError({ code });
      expect(error.code).toBe('INVALID_CREDENTIALS');
      expect(error.message).toBe(copy.auth.signIn.invalid);
    }
  });

  it('maps Google collision and network errors', () => {
    expect(toAppError({ code: 'auth/account-exists-with-different-credential' })).toMatchObject({
      code: 'GOOGLE_COLLISION',
      message: copy.auth.signIn.googleCollision,
    });
    expect(toAppError({ code: 'auth/network-request-failed' })).toMatchObject({
      code: 'OFFLINE',
      message: copy.errors.offlineForm,
      retryable: true,
    });
    expect(toAppError({ code: 'auth/too-many-requests' })).toMatchObject({
      code: 'RATE_LIMITED',
      message: copy.errors.tooMany,
      retryable: true,
    });
  });

  it('maps Firestore permission errors and Worker codes', () => {
    expect(toAppError({ code: 'permission-denied' })).toMatchObject({ code: 'PERMISSION_DENIED' });
    expect(toAppError({ code: 'AI_BUSY' })).toMatchObject({ code: 'AI_BUSY', retryable: true });
    expect(toAppError({ code: 'NOT_FOUND' })).toMatchObject({ code: 'NOT_FOUND', retryable: false });
  });

  it('never exposes raw error messages', () => {
    const raw = { code: 'auth/internal-error', message: 'Firebase: Error (auth/internal-error).' };
    const mapped = toAppError(raw);
    expect(mapped.message).toBe(copy.errors.generic);
    expect(mapped.message).not.toContain('Firebase');
    expect(toAppError({ name: 'AbortError' }).code).toBe('CLIENT_TIMEOUT');
    expect(toAppError(new AppError('OFFLINE', 'custom')).message).toBe('custom');
    expect(toAppError(null).code).toBe('INTERNAL_ERROR');
  });

  // TEST-18: every error code the Worker emits on /v1 routes maps to its own user copy (FAIL-24).
  it.each([
    'VALIDATION_ERROR',
    'UNAUTHORIZED',
    'PAYLOAD_TOO_LARGE',
    'NOT_FOUND',
    'INTERNAL_ERROR',
    'AI_DAILY_LIMIT_REACHED',
    'AI_BUSY',
    'AI_UNAVAILABLE',
    'RATE_LIMITED',
    'CALENDAR_NOT_CONNECTED',
    'CALENDAR_RECONNECT_REQUIRED',
    'CALENDAR_UPSTREAM_ERROR',
    'CALENDAR_NOT_CONFIGURED',
  ])('maps Worker code %s to plain copy', (code) => {
    const mapped = toAppError({ code, message: 'raw worker text' });
    expect(mapped.code).toBe(code);
    expect(mapped.message).not.toBe('raw worker text');
    expect(mapped.message).not.toMatch(/[A-Z]{2,}_[A-Z]/);
    expect(mapped.message.toLowerCase()).not.toContain('remind');
  });
});
