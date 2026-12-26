/** API key models. Names match `docs/backend/openapi.json`. */

/** `ApiKeyResponse`: never contains the secret. */
export interface ApiKey {
  id: string;
  website_id: string;
  name: string;
  key_prefix: string;
  last_four: string;
  /** Empty: any origin may use the key. */
  allowed_origins: string[];
  /** False when paused or revoked. */
  is_active: boolean;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

/** `ApiKeyCreate` */
export interface ApiKeyCreate {
  name: string;
  allowed_origins: string[];
}

/** `ApiKeyUpdate` */
export interface ApiKeyUpdate {
  name?: string | null;
  allowed_origins?: string[] | null;
  is_active?: boolean | null;
}

/**
 * `ApiKeyCreatedResponse` (create and rotate). `api_key` is shown once: it is kept in
 * component state only, never cached, stored or logged. The Install tab shows
 * `embed_snippet`, which contains the key.
 */
export interface ApiKeyCreatedResponse {
  key: ApiKey;
  api_key: string;
  embed_snippet: string;
}

export type ApiKeyState = 'active' | 'paused' | 'revoked';
