import { API_ENDPOINTS } from '@/constants/api.constants';
import type {
  AnswerQuestionRequest,
  ChatRules,
  TrainedAnswer,
  TrainedAnswerInput,
  UnansweredQuestion,
  UnansweredStatus,
} from '@/features/training/types/training.types';
import { apiClient } from '@/lib/axios';
import type { PaginatedResponse, PaginationParams } from '@/types';

export type UnansweredListParams = PaginationParams & { status: UnansweredStatus };

export const trainingApi = {
  async unanswered(
    websiteId: string,
    params: UnansweredListParams,
  ): Promise<PaginatedResponse<UnansweredQuestion>> {
    const response = await apiClient.get<PaginatedResponse<UnansweredQuestion>>(
      API_ENDPOINTS.TRAINING.UNANSWERED(websiteId),
      { params },
    );
    return response.data;
  },

  async answer(
    websiteId: string,
    questionId: string,
    payload: AnswerQuestionRequest,
  ): Promise<TrainedAnswer> {
    const response = await apiClient.post<TrainedAnswer>(
      API_ENDPOINTS.TRAINING.ANSWER(websiteId, questionId),
      payload,
    );
    return response.data;
  },

  async setIgnored(
    websiteId: string,
    questionId: string,
    ignored: boolean,
  ): Promise<UnansweredQuestion> {
    const response = await apiClient.patch<UnansweredQuestion>(
      API_ENDPOINTS.TRAINING.UNANSWERED_BY_ID(websiteId, questionId),
      { ignored },
    );
    return response.data;
  },

  async trained(
    websiteId: string,
    params: PaginationParams,
  ): Promise<PaginatedResponse<TrainedAnswer>> {
    const response = await apiClient.get<PaginatedResponse<TrainedAnswer>>(
      API_ENDPOINTS.TRAINING.TRAINED(websiteId),
      { params },
    );
    return response.data;
  },

  async createTrained(websiteId: string, payload: TrainedAnswerInput): Promise<TrainedAnswer> {
    const response = await apiClient.post<TrainedAnswer>(
      API_ENDPOINTS.TRAINING.TRAINED(websiteId),
      payload,
    );
    return response.data;
  },

  async updateTrained(
    websiteId: string,
    answerId: string,
    payload: TrainedAnswerInput,
  ): Promise<TrainedAnswer> {
    const response = await apiClient.patch<TrainedAnswer>(
      API_ENDPOINTS.TRAINING.TRAINED_BY_ID(websiteId, answerId),
      payload,
    );
    return response.data;
  },

  async removeTrained(websiteId: string, answerId: string): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.TRAINING.TRAINED_BY_ID(websiteId, answerId));
  },

  async rules(websiteId: string): Promise<ChatRules> {
    const response = await apiClient.get<ChatRules>(API_ENDPOINTS.TRAINING.CHAT_RULES(websiteId));
    return response.data;
  },

  async updateRules(websiteId: string, payload: ChatRules): Promise<ChatRules> {
    const response = await apiClient.put<ChatRules>(
      API_ENDPOINTS.TRAINING.CHAT_RULES(websiteId),
      payload,
    );
    return response.data;
  },
};
