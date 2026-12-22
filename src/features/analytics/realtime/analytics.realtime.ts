import type { QueryClient } from '@tanstack/react-query';

import { analyticsKeys } from '@/features/analytics/hooks/useAnalytics';
import { failureKeys } from '@/features/failures/hooks/useFailures';
import { realtimeEvents } from '@/services/realtime/realtime.events';

/**
 * `analytics.changed` (coalesced, at most once a second per website) says new traffic was
 * recorded. Invalidation refetches only the queries on screen; the rest load fresh when opened.
 */
export function registerAnalyticsRealtimeHandlers(queryClient: QueryClient): () => void {
  return realtimeEvents.on('analytics.changed', ({ data }) => {
    // Usage analytics and top visitors count widget traffic only.
    if (data.channel === 'widget') {
      void queryClient.invalidateQueries({ queryKey: analyticsKeys.all(data.website_id) });
    }
    // Every call is in the failure rate's denominator, whichever channel it came from.
    void queryClient.invalidateQueries({ queryKey: failureKeys.summaries(data.website_id) });
  });
}
