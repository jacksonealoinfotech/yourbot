import { API_ENDPOINTS } from '@/constants/api.constants';
import type { UsageSummary, VisitorStats } from '@/features/analytics/types/analytics.types';
import { apiClient } from '@/lib/axios';
import type { PaginatedResponse, PaginationParams } from '@/types';

export const analyticsApi = {
  async summary(websiteId: string, days: number): Promise<UsageSummary> {
    const response = await apiClient.get<UsageSummary>(API_ENDPOINTS.ANALYTICS.SUMMARY(websiteId), {
      params: { days },
    });
    return response.data;
  },

  /** Visitors ranked by number of requests. */
  async visitors(
    websiteId: string,
    params: PaginationParams & { days: number },
  ): Promise<PaginatedResponse<VisitorStats>> {
    const response = await apiClient.get<PaginatedResponse<VisitorStats>>(
      API_ENDPOINTS.ANALYTICS.VISITORS(websiteId),
      { params },
    );
    return response.data;
  },
};
