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
});
