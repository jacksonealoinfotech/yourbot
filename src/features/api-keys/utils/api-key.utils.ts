import type { ApiKey, ApiKeyState } from '@/features/api-keys/types/api-key.types';
import type { Website } from '@/features/websites/types/website.types';
import { isWebsiteChatReady, WEBSITE_STATUS_META } from '@/features/websites/utils/website.utils';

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

/** Why new keys cannot be created yet, or `null` when they can. */
export function creationBlockedReason(website: Website): string | null {
  if (website.is_suspended) {
    return 'This website is suspended, so new keys cannot be created.';
  }
  if (!isWebsiteChatReady(website)) {
    const status = WEBSITE_STATUS_META[website.status].label.toLowerCase();
    return website.status === 'failed'
      ? 'Indexing failed, so the chatbot has nothing to answer from. Refresh the website, then create a key once it is ready.'
      : `The chatbot can be installed once indexing finishes (current status: ${status}). You can create a key as soon as it is ready.`;
  }
  return null;
}

/** When the widget last used one of the active keys: the only sign that it is installed. */
export function lastWidgetUse(keys: readonly ApiKey[]): string | null {
  return keys
    .filter((key) => apiKeyState(key) === 'active' && key.last_used_at !== null)
    .reduce<string | null>(
      (latest, { last_used_at: used }) => (used && (!latest || used > latest) ? used : latest),
      null,
    );
}
