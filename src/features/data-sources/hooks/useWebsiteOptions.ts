import { useMemo } from 'react';

import { useWebsitesQuery } from '@/features/websites/hooks/useWebsites';

/** The backend's largest page: enough for every owner's websites under the default quota. */
const WEBSITE_PAGE_SIZE = 100;

/** The owner's websites as select options, plus a name lookup by ID. */
export function useWebsiteOptions() {
  const query = useWebsitesQuery({ page: 1, page_size: WEBSITE_PAGE_SIZE });
  const items = query.data?.items;
  return useMemo(() => {
    const websites = items ?? [];
    return {
      options: websites.map((website) => ({
        value: website.id,
        label: `${website.name} (${website.domain})`,
      })),
      nameOf: (websiteId: string) =>
        websites.find((website) => website.id === websiteId)?.name ?? 'Unknown website',
      isLoading: query.isPending,
      isError: query.isError,
    };
  }, [items, query.isPending, query.isError]);
}
