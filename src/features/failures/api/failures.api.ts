import { API_ENDPOINTS } from '@/constants/api.constants';
import type {
  FailureEvent,
  FailureFilters,
  FailureSummary,
} from '@/features/failures/types/failure.types';
import { apiClient } from '@/lib/axios';
import type { PaginatedResponse, PaginationParams } from '@/types';

export const failuresApi = {
  async summary(
    websiteId: string,
    params: Omit<FailureFilters, 'reason'>,
  ): Promise<FailureSummary> {
    const response = await apiClient.get<FailureSummary>(
      API_ENDPOINTS.FAILURES.SUMMARY(websiteId),
      { params },
    );
    return response.data;
  },

  /** Failed calls, newest first. */
  async list(
    websiteId: string,
    params: FailureFilters & PaginationParams,
  ): Promise<PaginatedResponse<FailureEvent>> {
    const response = await apiClient.get<PaginatedResponse<FailureEvent>>(
      API_ENDPOINTS.FAILURES.LIST(websiteId),
      { params },
    );
    return response.data;
  },
};
