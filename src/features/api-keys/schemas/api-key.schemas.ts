import { z } from 'zod';

export const API_KEY_LIMITS = {
  NAME_MAX: 100,
  MAX_ORIGINS: 10,
} as const;

/** Mirrors the backend: `scheme://host[:port]`, http(s) only, nothing after the host. */
export function normalizeOrigin(value: string): string | null {
  const raw = value.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (!parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) {
    return null;
  }
  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    return null;
  }
  return parsed.origin;
}

export const apiKeyFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(API_KEY_LIMITS.NAME_MAX, `The name must be at most ${API_KEY_LIMITS.NAME_MAX} characters`),
  allowed_origins: z
    .array(
      z
        .string()
        .trim()
        .refine((value) => normalizeOrigin(value) !== null, {
          error: 'Enter origins only, such as https://www.example.com',
        }),
    )
    .max(API_KEY_LIMITS.MAX_ORIGINS, `Add at most ${API_KEY_LIMITS.MAX_ORIGINS} origins`),
});

export type ApiKeyFormValues = z.infer<typeof apiKeyFormSchema>;

/** Normalised, de-duplicated origins, as the backend stores them. */
export function toAllowedOrigins(values: readonly string[]): string[] {
  const origins = values.map(normalizeOrigin).filter((origin) => origin !== null);
  return [...new Set(origins)];
}
