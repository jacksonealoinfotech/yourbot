import { API_ENDPOINTS } from '@/constants/api.constants';
import type {
  Conversation,
  ConversationChannel,
  ConversationMessage,
} from '@/features/chat/types/chat.types';
import { apiClient } from '@/lib/axios';
import type { MessageResponse, PaginatedResponse, PaginationParams } from '@/types';

export interface ConversationListParams extends PaginationParams {
  channel?: ConversationChannel;
}

export const conversationsApi = {
  async list(
    websiteId: string,
    params: ConversationListParams,
  ): Promise<PaginatedResponse<Conversation>> {
    const response = await apiClient.get<PaginatedResponse<Conversation>>(
      API_ENDPOINTS.CHAT.CONVERSATIONS(websiteId),
      { params },
    );
    return response.data;
  },

  async get(websiteId: string, conversationId: string): Promise<Conversation> {
    const response = await apiClient.get<Conversation>(
      API_ENDPOINTS.CHAT.CONVERSATION(websiteId, conversationId),
    );
    return response.data;
  },

  /** Oldest first. */
  async messages(
    websiteId: string,
    conversationId: string,
    params: PaginationParams,
  ): Promise<PaginatedResponse<ConversationMessage>> {
    const response = await apiClient.get<PaginatedResponse<ConversationMessage>>(
      API_ENDPOINTS.CHAT.MESSAGES(websiteId, conversationId),
      { params },
    );
    return response.data;
  },

  async remove(websiteId: string, conversationId: string): Promise<MessageResponse> {
    const response = await apiClient.delete<MessageResponse>(
      API_ENDPOINTS.CHAT.CONVERSATION(websiteId, conversationId),
    );
    return response.data;
  },
};
