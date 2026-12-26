import { API_ENDPOINTS, API_HEADERS, HTTP_STATUS } from '@/constants/api.constants';
import type {
  IndexingJob,
  RefreshRequest,
  RefreshResult,
  StarterQuestions,
  StarterQuestionsUpdate,
  Website,
  WebsiteContact,
  WebsiteCreate,
  WebsiteCreatedResponse,
  WebsitePageDetail,
  WebsitePageSummary,
  WebsiteStatusResponse,
  WebsiteUpdate,
} from '@/features/websites/types/website.types';
import { apiClient } from '@/lib/axios';
import type { MessageResponse, PaginatedResponse, PaginationParams } from '@/types';

export const websitesApi = {
  async list(params: PaginationParams): Promise<PaginatedResponse<Website>> {
    const response = await apiClient.get<PaginatedResponse<Website>>(API_ENDPOINTS.WEBSITES.LIST, {
      params,
    });
    return response.data;
  },

  async get(websiteId: string): Promise<Website> {
    const response = await apiClient.get<Website>(API_ENDPOINTS.WEBSITES.BY_ID(websiteId));
    return response.data;
  },

  /** `idempotencyKey` makes a repeated submit (double click, retry) return the same website. */
  async create(payload: WebsiteCreate, idempotencyKey: string): Promise<WebsiteCreatedResponse> {
    const response = await apiClient.post<WebsiteCreatedResponse>(
      API_ENDPOINTS.WEBSITES.LIST,
      payload,
      { headers: { [API_HEADERS.IDEMPOTENCY_KEY]: idempotencyKey } },
    );
    return response.data;
  },

  async update(websiteId: string, payload: WebsiteUpdate): Promise<Website> {
    const response = await apiClient.patch<Website>(
      API_ENDPOINTS.WEBSITES.BY_ID(websiteId),
      payload,
    );
    return response.data;
  },

  async remove(websiteId: string): Promise<MessageResponse> {
    const response = await apiClient.delete<MessageResponse>(
      API_ENDPOINTS.WEBSITES.BY_ID(websiteId),
    );
    return response.data;
  },

  async refresh(websiteId: string, payload: RefreshRequest): Promise<RefreshResult> {
    const response = await apiClient.post<IndexingJob>(
      API_ENDPOINTS.WEBSITES.REFRESH(websiteId),
      payload,
    );
    return { job: response.data, started: response.status === HTTP_STATUS.ACCEPTED };
  },

  async status(websiteId: string): Promise<WebsiteStatusResponse> {
    const response = await apiClient.get<WebsiteStatusResponse>(
      API_ENDPOINTS.WEBSITES.STATUS(websiteId),
    );
    return response.data;
  },

  /** The 20 most recent jobs (not paginated by the backend). */
  async jobs(websiteId: string): Promise<IndexingJob[]> {
    const response = await apiClient.get<IndexingJob[]>(API_ENDPOINTS.WEBSITES.JOBS(websiteId));
    return response.data;
  },

  async pages(
    websiteId: string,
    params: PaginationParams,
  ): Promise<PaginatedResponse<WebsitePageSummary>> {
    const response = await apiClient.get<PaginatedResponse<WebsitePageSummary>>(
      API_ENDPOINTS.WEBSITES.PAGES(websiteId),
      { params },
    );
    return response.data;
  },

  async page(websiteId: string, pageId: string): Promise<WebsitePageDetail> {
    const response = await apiClient.get<WebsitePageDetail>(
      API_ENDPOINTS.WEBSITES.PAGE(websiteId, pageId),
    );
    return response.data;
  },

  /** Every verified contact (not paginated by the backend). */
  async contacts(websiteId: string): Promise<WebsiteContact[]> {
    const response = await apiClient.get<WebsiteContact[]>(
      API_ENDPOINTS.WEBSITES.CONTACTS(websiteId),
    );
    return response.data;
  },

  async starterQuestions(websiteId: string): Promise<StarterQuestions> {
    const response = await apiClient.get<StarterQuestions>(
      API_ENDPOINTS.WEBSITES.STARTER_QUESTIONS(websiteId),
    );
    return response.data;
  },

  async updateStarterQuestions(
    websiteId: string,
    payload: StarterQuestionsUpdate,
  ): Promise<StarterQuestions> {
    const response = await apiClient.put<StarterQuestions>(
      API_ENDPOINTS.WEBSITES.STARTER_QUESTIONS(websiteId),
      payload,
    );
    return response.data;
  },
};
