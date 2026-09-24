export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'DUPLICATE'
  | 'FORM_CLOSED'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'GOOGLE_NOT_CONFIGURED'
  | 'GOOGLE_UNAVAILABLE'
  | 'GOOGLE_PERMISSION'
  | 'NOT_INITIALIZED'
  | 'PAYLOAD_TOO_LARGE'
  | 'INTERNAL'

const DEFAULT_STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  DUPLICATE: 409,
  FORM_CLOSED: 403,
  RATE_LIMITED: 429,
  CONFLICT: 409,
  GOOGLE_NOT_CONFIGURED: 503,
  GOOGLE_UNAVAILABLE: 503,
  GOOGLE_PERMISSION: 502,
  NOT_INITIALIZED: 503,
  PAYLOAD_TOO_LARGE: 413,
  INTERNAL: 500,
}

/** An error whose message is safe to show to the user. */
export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly details?: unknown

  constructor(code: ErrorCode, message: string, details?: unknown, status?: number) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status ?? DEFAULT_STATUS[code]
    this.details = details
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError
