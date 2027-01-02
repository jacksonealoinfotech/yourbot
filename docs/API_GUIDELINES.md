# API & Security Guidelines

## Networking Layer (`src/lib/axios.ts`)

Ordinary REST calls use `apiClient`. Browser sessions use a dedicated Axios instance.

- **Base URL & Timeout:** Configured from validated environment variables (`envConfig`).
- **Endpoint Constants:** Define all routes in `src/constants/api.constants.ts`.
- **Request Interceptor:** Attaches `Authorization: Bearer <token>` only when an in-memory token exists in `tokenService`.
- **Response Interceptor & Single-Flight Refresh:**
  - When a request receives `401 Unauthorized` (excluding login/refresh/register endpoints and already-retried requests), the interceptor enters a single-flight refresh flow.
  - Concurrent `401` requests are queued and resolved once the single refresh request succeeds, then automatically retried.
  - A refresh 401 ends the session. Other failures wait for an explicit retry.
- **Error Normalization:** Every error is converted via `normalizeApiError` (`src/utils/error.utils.ts`) into a typed `ApiError`. Internal `5xx` details are replaced with safe user-facing messages.

## TanStack Query Conventions

- Define query key factories per feature (e.g., `projectKeys` in `src/features/example/hooks/useProjects.ts`).
- Global `QueryCache` and `MutationCache` handlers in `src/lib/query-client.ts` automatically display toast notifications unless `meta: { suppressErrorToast: true }` is specified (e.g., for inline form errors).

## Backend-Dependent Security Requirements

When connecting this frontend to a real backend, ensure the server enforces:

1. **Bearer tokens kept in memory:**
   - Only the access token is visible to the app. The server rotates a host-only HttpOnly cookie.
2. **CORS Configuration:**
   - The backend's `ALLOWED_CORS_ORIGINS` must list this app's origin explicitly. It is also checked during the realtime WebSocket handshake.
3. **CSRF:**
   - Session POSTs require `X-CSRF: 1` and the exact browser Origin.
4. **Content Security Policy (CSP):**
   - Serve strict CSP headers from your CDN/edge server (`default-src 'self'`, disallow inline scripts).

## Browser sessions

Set `ALLOWED_CORS_ORIGINS` to include the exact frontend origin for each environment.
Use `http://localhost:5173` for development, `http://localhost:4173` for preview and
`https://yourbot-84ll.vercel.app` for production. Match the scheme, hostname and port exactly.

Only `/api/v1/auth/session/` goes through the same-origin proxy. Vite targets the origin of
`VITE_API_BASE_URL` and Vercel targets `common-chatbot.onrender.com`. Keep the configured
REST API on the same backend. OTP request, profile, SSE and WebSocket traffic use the configured API directly.

After deployment, use a fresh browser profile and the Network panel.

1. Open a protected link. A missing cookie should return 401 on refresh. HTML or 405 indicates a routing problem.
2. Sign in and reload the link. Verify the browser Origin reaches the backend unchanged, Host names the backend and X-CSRF is 1. Verify Set-Cookie retains its attributes and the next refresh sends the cookie. Compare header presence and attributes without recording credentials.
3. Confirm one bodyless refresh per reload, followed by an authorized profile request. Test two tabs and sign out. Both should close their sockets and a reload should stay signed out.
4. Investigate 403 against the allowlist and proxy headers. Never construct an Origin. If forwarding loses required headers, replace only the session rewrite with a scoped server proxy.

A non-secret logout marker in local storage blocks restoration until the server confirms logout.
