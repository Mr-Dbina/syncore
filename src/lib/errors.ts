import { copy } from './copy';

export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'PAYLOAD_TOO_LARGE'
  | 'NOT_FOUND'
  | 'AI_DAILY_LIMIT_REACHED'
  | 'AI_BUSY'
  | 'AI_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'CALENDAR_NOT_CONNECTED'
  | 'CALENDAR_RECONNECT_REQUIRED'
  | 'CALENDAR_UPSTREAM_ERROR'
  | 'CALENDAR_NOT_CONFIGURED'
  | 'INTERNAL_ERROR'
  | 'OFFLINE'
  | 'CLIENT_TIMEOUT'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_INVALID'
  | 'EMAIL_IN_USE'
  | 'GOOGLE_COLLISION'
  | 'GOOGLE_UNAVAILABLE'
  | 'GOOGLE_CANCELLED'
  | 'PERMISSION_DENIED'
  | 'REAUTH_REQUIRED'
  | 'CONFLICT';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly retryable: boolean;

  constructor(code: AppErrorCode, message: string, retryable = false) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.retryable = retryable;
  }
}

const WORKER_CODES: Record<string, { message: string; retryable: boolean }> = {
  VALIDATION_ERROR: { message: 'Check your entries.', retryable: false },
  UNAUTHORIZED: { message: 'Session expired. Sign in again.', retryable: false },
  PAYLOAD_TOO_LARGE: { message: "That's too much text.", retryable: false },
  NOT_FOUND: { message: "We couldn't find that.", retryable: false },
  AI_DAILY_LIMIT_REACHED: { message: "You've used all 20 AI breakdowns for today.", retryable: false },
  AI_BUSY: { message: 'AI is taking a short break. Try again in about 30 seconds.', retryable: true },
  AI_UNAVAILABLE: { message: "AI couldn't build that. Your task is unchanged.", retryable: true },
  RATE_LIMITED: { message: copy.errors.tooMany, retryable: true },
  CALENDAR_NOT_CONNECTED: { message: "Google Calendar isn't connected.", retryable: false },
  CALENDAR_RECONNECT_REQUIRED: { message: 'Reconnect Google Calendar to keep syncing.', retryable: false },
  CALENDAR_UPSTREAM_ERROR: { message: "Google Calendar didn't respond. Try again.", retryable: true },
  CALENDAR_NOT_CONFIGURED: { message: "Google Calendar isn't set up yet.", retryable: false },
  INTERNAL_ERROR: { message: copy.errors.generic, retryable: true },
  CONFLICT: { message: 'This changed on another device. Reload and try again.', retryable: true },
};

const FIREBASE_AUTH_CODES: Record<string, AppErrorCode> = {
  'auth/invalid-credential': 'INVALID_CREDENTIALS',
  'auth/wrong-password': 'INVALID_CREDENTIALS',
  'auth/user-not-found': 'INVALID_CREDENTIALS',
  'auth/invalid-login-credentials': 'INVALID_CREDENTIALS',
  'auth/invalid-email': 'EMAIL_INVALID',
  'auth/email-already-in-use': 'EMAIL_IN_USE',
  'auth/account-exists-with-different-credential': 'GOOGLE_COLLISION',
  'auth/network-request-failed': 'OFFLINE',
  'auth/too-many-requests': 'RATE_LIMITED',
  'auth/user-disabled': 'UNAUTHORIZED',
  'auth/requires-recent-login': 'REAUTH_REQUIRED',
  'permission-denied': 'PERMISSION_DENIED',
};

function codeOf(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
  if (name === 'AbortError') {
    return new AppError('CLIENT_TIMEOUT', 'That took too long. Check your connection and try again.', true);
  }

  const code = codeOf(error);
  if (!code) return new AppError('INTERNAL_ERROR', copy.errors.generic, true);

  const worker = WORKER_CODES[code];
  if (worker) return new AppError(code as AppErrorCode, worker.message, worker.retryable);

  switch (FIREBASE_AUTH_CODES[code]) {
    case 'INVALID_CREDENTIALS':
      return new AppError('INVALID_CREDENTIALS', copy.auth.signIn.invalid, false);
    case 'EMAIL_INVALID':
      return new AppError('EMAIL_INVALID', copy.validation.email, false);
    case 'EMAIL_IN_USE':
      return new AppError('EMAIL_IN_USE', copy.validation.emailInUse, false);
    case 'GOOGLE_COLLISION':
      return new AppError('GOOGLE_COLLISION', copy.auth.signIn.googleCollision, false);
    case 'OFFLINE':
      return new AppError('OFFLINE', copy.errors.offlineForm, true);
    case 'RATE_LIMITED':
      return new AppError('RATE_LIMITED', copy.errors.tooMany, true);
    case 'UNAUTHORIZED':
      return new AppError('UNAUTHORIZED', 'Session expired. Sign in again.', false);
    case 'REAUTH_REQUIRED':
      return new AppError('REAUTH_REQUIRED', 'Sign in again to continue.', false);
    case 'PERMISSION_DENIED':
      return new AppError('PERMISSION_DENIED', copy.errors.permissionDenied, false);
    default:
      return new AppError('INTERNAL_ERROR', copy.errors.generic, true);
  }
}
