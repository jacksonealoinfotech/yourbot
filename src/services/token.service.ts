import type { TokenResponse } from '@/types/auth.types';

/** Refresh this long before the access token expires, so in-flight requests never carry a stale one. */
const EXPIRY_SKEW_MS = 30_000;

type TokenListener = (accessToken: string | null) => void;

/** Only the access credential is visible to JavaScript. */
class TokenService {
  private accessToken: string | null = null;
  // Invalidate pending requests on sign-out, even during initial hydration.
  private epoch = 0;
  get generation() {
    return this.epoch;
  }
  private expiresAt: number | null = null;
  private readonly listeners = new Set<TokenListener>();

  /** The current access token, or `null` when there is none or it has expired. */
  getAccessToken(): string | null {
    if (this.expiresAt !== null && Date.now() >= this.expiresAt) {
      return null;
    }
    return this.accessToken;
  }

  hasSession(): boolean {
    return this.accessToken !== null;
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
    this.expiresAt = Date.now() + tokens.expires_in * 1000;
    this.notify();
  }

  clearTokens(): void {
    const hadTokens = this.accessToken !== null;
    this.accessToken = null;
    this.epoch += 1;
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
