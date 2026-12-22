import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { analyticsApi } from '@/features/analytics/api/analytics.api';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import type { PaginationParams } from '@/types';

export type VisitorListParams = PaginationParams & { days: number };

export const analyticsKeys = {
  all: (websiteId: string) => [...websiteKeys.detail(websiteId), 'analytics'] as const,
  summary: (websiteId: string, days: number) =>
    [...analyticsKeys.all(websiteId), 'summary', days] as const,
  visitorLists: (websiteId: string) => [...analyticsKeys.all(websiteId), 'visitors'] as const,
  visitors: (websiteId: string, params: VisitorListParams) =>
    [...analyticsKeys.visitorLists(websiteId), params] as const,
};

export function useUsageSummaryQuery(websiteId: string, days: number) {
  return useQuery({
    queryKey: analyticsKeys.summary(websiteId, days),
    queryFn: () => analyticsApi.summary(websiteId, days),
    placeholderData: keepPreviousData,
  });
}

export function useVisitorsQuery(websiteId: string, params: VisitorListParams) {
  return useQuery({
    queryKey: analyticsKeys.visitors(websiteId, params),
    queryFn: () => analyticsApi.visitors(websiteId, params),
    placeholderData: keepPreviousData,
  });
}
