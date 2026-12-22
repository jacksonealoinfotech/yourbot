import { useQuery } from '@tanstack/react-query';

import { chatbotHealthApi } from '@/features/chatbot-health/api/chatbot-health.api';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';

export const HEALTH_KEY_PART = 'health';

export const chatbotHealthKeys = {
  detail: (websiteId: string) => [...websiteKeys.detail(websiteId), HEALTH_KEY_PART] as const,
};

/** The checks touch the search index and the AI models, so the card loads them on its own. */
export function useChatbotHealthQuery(websiteId: string) {
  return useQuery({
    queryKey: chatbotHealthKeys.detail(websiteId),
    queryFn: () => chatbotHealthApi.get(websiteId),
    meta: { suppressErrorToast: true },
    refetchOnWindowFocus: false,
  });
}
