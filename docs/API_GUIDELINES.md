# API & Security Guidelines

## Networking Layer (`src/lib/axios.ts`)

All HTTP traffic passes through the centralized `apiClient` instance:

- **Base URL & Timeout:** Configured from validated environment variables (`envConfig`).
- **Endpoint Constants:** Define all routes in `src/constants/api.constants.ts`.
- **Request Interceptor:** Attaches `Authorization: Bearer <token>` only when an in-memory token exists in `tokenService`.
- **Response Interceptor & Single-Flight Refresh:**
  - When a request receives `401 Unauthorized` (excluding login/refresh/register endpoints and already-retried requests), the interceptor enters a single-flight refresh flow.
  - Concurrent `401` requests are queued and resolved once the single refresh request succeeds, then automatically retried.
  - If refresh fails, in-memory tokens are cleared and `onSessionExpiredCallback` triggers a clean logout + notification.
- **Error Normalization:** Every error is converted via `normalizeApiError` (`src/utils/error.utils.ts`) into a typed `ApiError`. Internal `5xx` details are replaced with safe user-facing messages.

## TanStack Query Conventions

- Define query key factories per feature (e.g., `projectKeys` in `src/features/example/hooks/useProjects.ts`).
- Global `QueryCache` and `MutationCache` handlers in `src/lib/query-client.ts` automatically display toast notifications unless `meta: { suppressErrorToast: true }` is specified (e.g., for inline form errors).

## Backend-Dependent Security Requirements

When connecting this frontend to a real backend, ensure the server enforces:

1. **Bearer tokens kept in memory:**
   - The chatbot backend returns an access token (15 minutes) and a rotating refresh token in the response body. Both stay in memory (`src/services/token.service.ts`), never in `localStorage`, `sessionStorage` or cookies, so a page reload signs the user out.
   - Refresh tokens rotate on every `/auth/refresh`, and reusing an old one revokes the whole session family. `src/lib/axios.ts` therefore runs exactly one refresh at a time; every 401 waits for it.
2. **CORS Configuration:**
   - The backend's `ALLOWED_CORS_ORIGINS` must list this app's origin explicitly. It is also checked during the realtime WebSocket handshake.
3. **CSRF:**
   - Requests carry `Authorization: Bearer …` rather than cookies, so cross-site requests cannot borrow the session.
4. **Content Security Policy (CSP):**
   - Serve strict CSP headers from your CDN/edge server (`default-src 'self'`, disallow inline scripts).
