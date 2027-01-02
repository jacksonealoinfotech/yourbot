import { http, HttpResponse } from 'msw';

import { appConfig } from '@/config/app.config';
import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { USER_ROLES } from '@/constants/app.constants';
import type { AuthUser, TokenResponse } from '@/types';

export const baseUrl = appConfig.api.baseUrl;

/** Login code the mocked backend accepts. Test-only value. */
export const MOCK_CODE = '123456';

export function mockUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: '7f9c2ba4-e88f-4d2b-9a43-5a2f7c1d0e11',
    email: 'owner@example.com',
    full_name: 'Taylor Owner',
    role: USER_ROLES.USER,
    is_active: true,
    is_verified: false,
    version: 1,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

let tokenCounter = 0;

/** A distinct access credential per call. */
export function mockTokens(overrides: Partial<TokenResponse> = {}): TokenResponse {
  tokenCounter += 1;
  return {
    access_token: `access-${tokenCounter}`,
    token_type: 'bearer',
    expires_in: 900,
    ...overrides,
  };
}

/** The backend error envelope. */
export function errorEnvelope(
  status: number,
  code: string,
  message: string,
  details: unknown = null,
  headers?: Record<string, string>,
) {
  return HttpResponse.json(
    { error: { code, message, details, request_id: 'req-test-123' } },
    { status, headers },
  );
}

/** Mirrors the backend auth contract (`docs/backend/openapi.json`). */
export const handlers = [
  http.post(`${baseUrl}${API_ENDPOINTS.AUTH.OTP_REQUEST}`, () =>
    HttpResponse.json({ message: 'If the account exists, a code was sent.', expires_in: 600 }),
  ),

  http.post(
    `${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.OTP_VERIFY}`,
    async ({ request }) => {
      const body = (await request.json()) as { email?: string; code?: string };
      if (body.code !== MOCK_CODE) {
        return errorEnvelope(
          HTTP_STATUS.UNAUTHORIZED,
          'AUTHENTICATION_FAILED',
          'Invalid or expired code.',
        );
      }
      return HttpResponse.json(mockTokens());
    },
  ),

  http.post(
    `${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REGISTER}`,
    async ({ request }) => {
      const body = (await request.json()) as { email: string; full_name: string };
      return HttpResponse.json(
        { user: mockUser({ email: body.email, full_name: body.full_name }), tokens: mockTokens() },
        { status: HTTP_STATUS.CREATED },
      );
    },
  ),

  http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () =>
    HttpResponse.json(mockTokens()),
  ),

  http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.LOGOUT}`, () =>
    HttpResponse.json({ message: 'Successfully logged out.' }),
  ),

  http.get(`${baseUrl}${API_ENDPOINTS.USERS.ME}`, ({ request }) => {
    if (!request.headers.get('Authorization')?.startsWith('Bearer ')) {
      return errorEnvelope(HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_FAILED', 'Not authenticated.');
    }
    return HttpResponse.json(mockUser());
  }),

  // Read by the playground's empty state; tests about the questions override it.
  http.get(`${baseUrl}/websites/:websiteId/starter-questions`, () =>
    HttpResponse.json({ questions: [], is_default: false }),
  ),
];
