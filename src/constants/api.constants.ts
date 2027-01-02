export const API_ENDPOINTS = {
  AUTH: {
    OTP_REQUEST: '/auth/otp/request',
    OTP_VERIFY: '/auth/session/otp/verify',
    REGISTER: '/auth/session/register',
    LOGOUT: '/auth/session/logout',
    REFRESH: '/auth/session/refresh',
  },
  USERS: {
    ME: '/users/me',
  },
  WEBSITES: {
    LIST: '/websites',
    BY_ID: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}`,
    REFRESH: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/refresh`,
    STATUS: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/status`,
    JOBS: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/jobs`,
    PAGES: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/pages`,
    PAGE: (websiteId: string, pageId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(pageId)}`,
    CONTACTS: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/contacts`,
    HEALTH: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/chatbot/health`,
    STARTER_QUESTIONS: (websiteId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/starter-questions`,
  },
  CHAT: {
    ASK: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/chat`,
    STREAM: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/chat/stream`,
    TEST: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/chat/test`,
    CONVERSATIONS: (websiteId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/conversations`,
    CONVERSATION: (websiteId: string, conversationId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/conversations/${encodeURIComponent(conversationId)}`,
    MESSAGES: (websiteId: string, conversationId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/conversations/${encodeURIComponent(conversationId)}/messages`,
  },
  ANALYTICS: {
    SUMMARY: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/analytics`,
    VISITORS: (websiteId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/analytics/visitors`,
  },
  FAILURES: {
    LIST: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/failures`,
    SUMMARY: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/failures/summary`,
  },
  BLOCKS: {
    LIST: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/blocks`,
    BY_ID: (websiteId: string, blockId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/blocks/${encodeURIComponent(blockId)}`,
  },
  TRAINING: {
    UNANSWERED: (websiteId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/unanswered-questions`,
    UNANSWERED_BY_ID: (websiteId: string, questionId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/unanswered-questions/${encodeURIComponent(questionId)}`,
    ANSWER: (websiteId: string, questionId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/unanswered-questions/${encodeURIComponent(questionId)}/answer`,
    TRAINED: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/trained-answers`,
    TRAINED_BY_ID: (websiteId: string, answerId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/trained-answers/${encodeURIComponent(answerId)}`,
    CHAT_RULES: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/chat-rules`,
  },
  API_KEYS: {
    LIST: (websiteId: string) => `/websites/${encodeURIComponent(websiteId)}/api-keys`,
    BY_ID: (websiteId: string, keyId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/api-keys/${encodeURIComponent(keyId)}`,
    ROTATE: (websiteId: string, keyId: string) =>
      `/websites/${encodeURIComponent(websiteId)}/api-keys/${encodeURIComponent(keyId)}/rotate`,
  },
  DATA_SOURCES: {
    LIST: '/data-sources',
    FORMATS: '/data-sources/formats',
    TEST: '/data-sources/test',
    UPLOAD: '/data-sources/upload',
    BY_ID: (sourceId: string) => `/data-sources/${encodeURIComponent(sourceId)}`,
    SCHEMA: (sourceId: string) => `/data-sources/${encodeURIComponent(sourceId)}/schema`,
    PREVIEW: (sourceId: string) => `/data-sources/${encodeURIComponent(sourceId)}/preview`,
    SYNC: (sourceId: string) => `/data-sources/${encodeURIComponent(sourceId)}/sync`,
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
  BAD_GATEWAY: 502,
} as const;

/** Error codes from the backend error envelope that the UI handles specifically. */
export const API_ERROR_CODES = {
  AUTHENTICATION_FAILED: 'AUTHENTICATION_FAILED',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNSAFE_URL: 'UNSAFE_URL',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  RESOURCE_CONFLICT: 'RESOURCE_CONFLICT',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  WEBSITE_NOT_READY: 'WEBSITE_NOT_READY',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  DATA_SOURCE_ERROR: 'DATA_SOURCE_ERROR',
  EXTERNAL_SERVICE_ERROR: 'EXTERNAL_SERVICE_ERROR',
} as const;
