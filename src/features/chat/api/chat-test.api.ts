import { API_ENDPOINTS } from '@/constants/api.constants';
import type { ChatTestResponse } from '@/features/chat/types/chat.types';
import { apiClient } from '@/lib/axios';

/** The model can take a while; the default client timeout would cut a slow answer short. */
const EXPLAIN_TIMEOUT_MS = 90_000;

export const chatTestApi = {
  /** Asks a question and returns how the answer was built. Nothing is saved or counted. */
  async explain(websiteId: string, message: string): Promise<ChatTestResponse> {
    const response = await apiClient.post<ChatTestResponse>(
      API_ENDPOINTS.CHAT.TEST(websiteId),
      { message },
      { timeout: EXPLAIN_TIMEOUT_MS },
    );
    return response.data;
  },
};
