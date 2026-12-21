export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    CHANGE_PASSWORD: '/auth/change-password',
  },
  USERS: {
    ME: '/users/me',
  },
} as const;

export const API_HEADERS = {
  IDEMPOTENCY_KEY: 'Idempotency-Key',
  RETRY_AFTER: 'retry-after',
  REQUEST_ID: 'x-request-id',
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
} as const;

/** Error codes from the backend error envelope that the UI handles specifically. */
export const API_ERROR_CODES = {
  AUTHENTICATION_FAILED: 'AUTHENTICATION_FAILED',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNSAFE_URL: 'UNSAFE_URL',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  RESOURCE_CONFLICT: 'RESOURCE_CONFLICT',
  WEBSITE_NOT_READY: 'WEBSITE_NOT_READY',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
} as const;
