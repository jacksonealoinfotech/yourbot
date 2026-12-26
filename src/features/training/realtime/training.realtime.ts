import type { QueryClient } from '@tanstack/react-query';

import { trainingKeys } from '@/features/training/hooks/useTraining';
import { realtimeEvents } from '@/services/realtime/realtime.events';

/** A new or repeated question changes order and counts, so the lists refetch. */
export function registerTrainingRealtimeHandlers(queryClient: QueryClient): () => void {
  return realtimeEvents.on('unanswered_question.recorded', ({ data }) => {
    void queryClient.invalidateQueries({
      queryKey: trainingKeys.unansweredLists(data.website_id),
    });
  });
}
