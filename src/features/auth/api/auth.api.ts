import { API_ENDPOINTS } from '@/constants/api.constants';
import { apiClient } from '@/lib/axios';
import { tokenService } from '@/services/token.service';
import type {
  AuthSession,
  AuthUser,
  LoginRequest,
  MessageResponse,
  PasswordChangeRequest,
  RefreshTokenRequest,
  RegisterRequest,
  RegisterResponse,
  TokenResponse,
} from '@/types';

export const authApi = {
  /** `POST /auth/login` returns tokens only; the profile comes from `GET /users/me`. */
  async login(credentials: LoginRequest): Promise<AuthSession> {
    const response = await apiClient.post<TokenResponse>(API_ENDPOINTS.AUTH.LOGIN, credentials);
    const tokens = response.data;
    tokenService.setTokens(tokens);
    try {
      const user = await authApi.getCurrentUser();
      return { user, tokens };
    } catch (error: unknown) {
      tokenService.clearTokens();
      throw error;
    }
  },

  async register(payload: RegisterRequest): Promise<AuthSession> {
    const response = await apiClient.post<RegisterResponse>(API_ENDPOINTS.AUTH.REGISTER, payload);
    return { user: response.data.user, tokens: response.data.tokens };
  },

  async getCurrentUser(): Promise<AuthUser> {
    const response = await apiClient.get<AuthUser>(API_ENDPOINTS.USERS.ME);
    return response.data;
  },

  /** Revokes the current refresh token on the server. */
  async logout(): Promise<void> {
    const refreshToken = tokenService.getRefreshToken();
    if (!refreshToken) {
      return;
    }
    const payload: RefreshTokenRequest = { refresh_token: refreshToken };
    await apiClient.post<MessageResponse>(API_ENDPOINTS.AUTH.LOGOUT, payload);
  },

  async changePassword(payload: PasswordChangeRequest): Promise<MessageResponse> {
    const response = await apiClient.post<MessageResponse>(
      API_ENDPOINTS.AUTH.CHANGE_PASSWORD,
      payload,
    );
    return response.data;
  },

  /**
   * Opens a fresh token pair for this tab. Needed after a password change, because the backend
   * revokes every refresh token of the account, including the current one.
   */
  async reauthenticate(credentials: LoginRequest): Promise<TokenResponse> {
    const response = await apiClient.post<TokenResponse>(API_ENDPOINTS.AUTH.LOGIN, credentials);
    tokenService.setTokens(response.data);
    return response.data;
  },
};
