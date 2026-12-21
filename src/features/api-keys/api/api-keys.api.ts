import { API_ENDPOINTS, API_HEADERS } from '@/constants/api.constants';
import type {
  ApiKey,
  ApiKeyCreate,
  ApiKeyCreatedResponse,
  ApiKeyUpdate,
} from '@/features/api-keys/types/api-key.types';
import { apiClient } from '@/lib/axios';
import type { MessageResponse } from '@/types';

export const apiKeysApi = {
  /** Every key of the website, revoked ones included (not paginated by the backend). */
  async list(websiteId: string): Promise<ApiKey[]> {
    const response = await apiClient.get<ApiKey[]>(API_ENDPOINTS.API_KEYS.LIST(websiteId));
    return response.data;
  },

  async create(
    websiteId: string,
    payload: ApiKeyCreate,
    idempotencyKey: string,
  ): Promise<ApiKeyCreatedResponse> {
    const response = await apiClient.post<ApiKeyCreatedResponse>(
      API_ENDPOINTS.API_KEYS.LIST(websiteId),
      payload,
      { headers: { [API_HEADERS.IDEMPOTENCY_KEY]: idempotencyKey } },
    );
    return response.data;
  },

  async update(websiteId: string, keyId: string, payload: ApiKeyUpdate): Promise<ApiKey> {
    const response = await apiClient.patch<ApiKey>(
      API_ENDPOINTS.API_KEYS.BY_ID(websiteId, keyId),
      payload,
    );
    return response.data;
  },

  /** Permanent: a revoked key cannot be re-activated. */
  async revoke(websiteId: string, keyId: string): Promise<MessageResponse> {
    const response = await apiClient.delete<MessageResponse>(
      API_ENDPOINTS.API_KEYS.BY_ID(websiteId, keyId),
    );
    return response.data;
  },

  /** Revokes the key and issues a replacement with the same name and origins. */
  async rotate(
    websiteId: string,
    keyId: string,
    idempotencyKey: string,
  ): Promise<ApiKeyCreatedResponse> {
    const response = await apiClient.post<ApiKeyCreatedResponse>(
      API_ENDPOINTS.API_KEYS.ROTATE(websiteId, keyId),
      undefined,
      { headers: { [API_HEADERS.IDEMPOTENCY_KEY]: idempotencyKey } },
    );
    return response.data;
  },
};
