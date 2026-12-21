import type { UseQueryResult } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';

import type {
  IndexingJob,
  Website,
  WebsiteStatusResponse,
} from '@/features/websites/types/website.types';

/** What the website detail shell passes to its tabs. */
export interface WebsiteDetailContext {
  website: Website;
  latestJob: IndexingJob | null;
  statusQuery: UseQueryResult<WebsiteStatusResponse>;
}

export function useWebsiteDetailContext(): WebsiteDetailContext {
  return useOutletContext<WebsiteDetailContext>();
}
