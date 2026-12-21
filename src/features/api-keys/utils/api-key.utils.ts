import type { ApiKey, ApiKeyState } from '@/features/api-keys/types/api-key.types';

export function apiKeyState(key: Pick<ApiKey, 'is_active' | 'revoked_at'>): ApiKeyState {
  if (key.revoked_at !== null) {
    return 'revoked';
  }
  return key.is_active ? 'active' : 'paused';
}

/** The masked form shown in lists, e.g. `wcb_live_a1b2c3d…9f0e`. */
export function maskApiKey(key: Pick<ApiKey, 'key_prefix' | 'last_four'>): string {
  return `${key.key_prefix}…${key.last_four}`;
}

/** Active first, then paused, then revoked; newest first within each group. */
export function sortApiKeys(keys: readonly ApiKey[]): ApiKey[] {
  const rank: Record<ApiKeyState, number> = { active: 0, paused: 1, revoked: 2 };
  return [...keys].sort(
    (a, b) =>
      rank[apiKeyState(a)] - rank[apiKeyState(b)] || b.created_at.localeCompare(a.created_at),
  );
}

/** Upserts a key into a list (used by mutations and socket events). */
export function upsertApiKey(keys: readonly ApiKey[], key: ApiKey): ApiKey[] {
  const index = keys.findIndex((item) => item.id === key.id);
  if (index === -1) {
    return [key, ...keys];
  }
  const next = [...keys];
  next[index] = key;
  return next;
}

export interface WidgetOptions {
  title: string;
  color: string;
  position: 'right' | 'left';
}

export const DEFAULT_WIDGET_COLOR = '#2563eb';

/** The widget accepts `#rgb` to `#rrggbbaa`; anything else falls back to its default colour. */
export const WIDGET_COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Adds the optional widget attributes (`data-title`, `data-color`, `data-position`) to the
 * snippet the server returned. Defaults are left out, so an untouched snippet stays unchanged.
 */
export function customizeEmbedSnippet(snippet: string, options: WidgetOptions): string {
  const attributes: string[] = [];
  const title = options.title.trim();
  if (title) {
    attributes.push(`data-title="${escapeAttribute(title)}"`);
  }
  const color = options.color.trim();
  if (WIDGET_COLOR_PATTERN.test(color) && color.toLowerCase() !== DEFAULT_WIDGET_COLOR) {
    attributes.push(`data-color="${color}"`);
  }
  if (options.position === 'left') {
    attributes.push('data-position="left"');
  }
  if (attributes.length === 0) {
    return snippet;
  }
  const extra = ` ${attributes.join(' ')}`;
  const insertAt = snippet.search(/\s+defer\b|><\/script>/);
  return insertAt === -1
    ? snippet
    : `${snippet.slice(0, insertAt)}${extra}${snippet.slice(insertAt)}`;
}
