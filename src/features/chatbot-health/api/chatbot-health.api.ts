import { API_ENDPOINTS } from '@/constants/api.constants';
import type { ChatbotHealth } from '@/features/chatbot-health/types/chatbot-health.types';
import { apiClient } from '@/lib/axios';

export const chatbotHealthApi = {
  async get(websiteId: string): Promise<ChatbotHealth> {
    const response = await apiClient.get<ChatbotHealth>(API_ENDPOINTS.WEBSITES.HEALTH(websiteId));
    return response.data;
  },
};
