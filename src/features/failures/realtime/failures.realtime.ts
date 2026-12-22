import type { QueryClient } from '@tanstack/react-query';

import { prependFailure } from '@/features/failures/hooks/useFailures';
import { realtimeEvents } from '@/services/realtime/realtime.events';

export function registerFailureRealtimeHandlers(queryClient: QueryClient): () => void {
  return realtimeEvents.on('failure.recorded', ({ data }) => {
    if (data.website_id) {
      prependFailure(queryClient, data.website_id, data.failure);
    }
  });
}
