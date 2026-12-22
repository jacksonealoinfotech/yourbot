import DOMPurify from 'dompurify';

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);

/**
 * Sanitizes untrusted HTML using DOMPurify before rendering.
 * Prefer plain text / JSX wherever possible instead of injecting HTML.
 */
export function sanitizeHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
  });
}

/**
 * Validates that external URLs use safe protocols (blocks javascript:, data:, vbscript:).
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/** Schemes a chatbot action may open: web links, phone calls and emails. Nothing else. */
const ALLOWED_ACTION_PROTOCOLS = new Set(['https:', 'http:', 'tel:', 'mailto:']);

/**
 * Scheme guard for chatbot action URLs (bot output is untrusted). Returns the normalised URL when
 * its scheme is `https:`, `http:`, `tel:` or `mailto:`, otherwise `null` (so `javascript:`,
 * `data:`, relative and malformed URLs are never rendered as links).
 */
export function safeActionUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_ACTION_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.hostname) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
