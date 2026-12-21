// Standard Worker response envelope (Doc 2 3.2) and a typed error that the app error boundary renders.

export interface ErrorDetail {
  path: string;
  code: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ErrorDetail[];
  readonly headers?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    options: { details?: ErrorDetail[]; headers?: Record<string, string> } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = options.details;
    this.headers = options.headers;
  }
}

export function ok<T>(data: T) {
  return { success: true as const, data, error: null };
}

export function errorBody(code: string, message: string, details?: ErrorDetail[]) {
  return {
    success: false as const,
    data: null,
    error: details === undefined ? { code, message } : { code, message, details },
  };
}

export const MESSAGES = {
  VALIDATION_ERROR: 'Request body is invalid',
  UNAUTHORIZED: 'Sign in again to continue.',
  PAYLOAD_TOO_LARGE: 'Request body is too large',
  NOT_FOUND: 'Not found',
  INTERNAL_ERROR: 'Something went wrong',
  AI_DAILY_LIMIT_REACHED: 'Daily AI limit reached',
  AI_BUSY: 'AI is busy. Try again shortly.',
  AI_UNAVAILABLE: 'AI could not complete the request',
  RATE_LIMITED: 'Too many attempts',
} as const;

export function validationError(issues: { path: PropertyKey[]; code: string }[]): ApiError {
  // Only paths and codes leave the Worker, never the submitted values.
  const details = issues.map((issue) => ({ path: issue.path.map(String).join('.'), code: issue.code }));
  return new ApiError(400, 'VALIDATION_ERROR', MESSAGES.VALIDATION_ERROR, { details });
}
