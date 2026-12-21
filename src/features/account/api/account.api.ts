import { API_ENDPOINTS } from '@/constants/api.constants';
import { apiClient } from '@/lib/axios';
import type { AuthUser, UserUpdate } from '@/types';

export const accountApi = {
  async getProfile(): Promise<AuthUser> {
    const response = await apiClient.get<AuthUser>(API_ENDPOINTS.USERS.ME);
    return response.data;
  },

  async updateProfile(payload: UserUpdate): Promise<AuthUser> {
    const response = await apiClient.patch<AuthUser>(API_ENDPOINTS.USERS.ME, payload);
    return response.data;
  },
};
