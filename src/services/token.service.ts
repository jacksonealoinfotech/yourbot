import type { TokenResponse } from '@/types/auth.types';

/** Refresh this long before the access token expires, so in-flight requests never carry a stale one. */
const EXPIRY_SKEW_MS = 30_000;

type TokenListener = (accessToken: string | null) => void;

/**
 * In-memory token manager.
 *
 * Security notes:
 * - Access and refresh tokens are NEVER persisted to localStorage or sessionStorage, which are
 *   readable by any XSS payload. A page reload or a new tab therefore requires signing in again.
 * - The backend rotates the refresh token on every `/auth/refresh`; reusing an old one revokes
 *   the whole session family, so `setTokens` must always be called with the newest pair.
 * - Tokens are never logged; listeners receive the access token only to re-authenticate the
 *   realtime socket.
 */
class TokenService {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private expiresAt: number | null = null;
  private readonly listeners = new Set<TokenListener>();

  /** The current access token, or `null` when there is none or it has expired. */
  getAccessToken(): string | null {
    if (this.expiresAt !== null && Date.now() >= this.expiresAt) {
      return null;
    }
    return this.accessToken;
  }

  getRefreshToken(): string | null {
    return this.refreshToken;
  }

  hasSession(): boolean {
    return this.refreshToken !== null;
  }

  /** True when the access token is missing or expires within the refresh skew. */
  needsRefresh(now = Date.now()): boolean {
    if (!this.accessToken) {
      return true;
    }
    return this.expiresAt !== null && now >= this.expiresAt - EXPIRY_SKEW_MS;
  }

  setTokens(tokens: TokenResponse): void {
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.expiresAt = Date.now() + tokens.expires_in * 1000;
    this.notify();
  }

  clearTokens(): void {
    const hadTokens = this.accessToken !== null || this.refreshToken !== null;
    this.accessToken = null;
    this.refreshToken = null;
    this.expiresAt = null;
    if (hadTokens) {
      this.notify();
    }
  }

  /** Called with the new access token after every change (sign-in, refresh, sign-out). */
  subscribe(listener: TokenListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.accessToken);
    }
  }
}

export const tokenService = new TokenService();
