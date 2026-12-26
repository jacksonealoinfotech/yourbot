import { useApiKeysQuery } from '@/features/api-keys/hooks/useApiKeys';
import { apiKeyState, lastWidgetUse } from '@/features/api-keys/utils/api-key.utils';
import { useConversationsQuery } from '@/features/chat/hooks/useConversations';
import type { SetupSignals } from '@/features/dashboard/utils/setup.utils';
import type { Website } from '@/features/websites/types/website.types';

/** What the owner has already done for this website; `null` until it is known. */
export function useSetupSignals(website: Website): SetupSignals | null {
  const keysQuery = useApiKeysQuery(website.id);
  const testsQuery = useConversationsQuery(website.id, {
    page: 1,
    page_size: 1,
    channel: 'playground',
  });
  if (!keysQuery.data || !testsQuery.data) {
    return null;
  }
  return {
    website,
    tested: testsQuery.data.meta.total_items > 0,
    hasActiveKey: keysQuery.data.some((key) => apiKeyState(key) === 'active'),
    installed: lastWidgetUse(keysQuery.data) !== null,
  };
}
