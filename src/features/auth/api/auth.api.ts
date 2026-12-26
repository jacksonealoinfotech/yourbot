import { API_ENDPOINTS } from '@/constants/api.constants';
import { apiClient } from '@/lib/axios';
import { tokenService } from '@/services/token.service';
import type {
  AuthSession,
  AuthUser,
  MessageResponse,
  OtpLoginRequest,
  OtpRequest,
  OtpRequestedResponse,
  RefreshTokenRequest,
  RegisterRequest,
  RegisterResponse,
  TokenResponse,
} from '@/types';

export const authApi = {
  /** Emails a login code, replacing any earlier one. */
  async requestOtp(payload: OtpRequest): Promise<OtpRequestedResponse> {
    const response = await apiClient.post<OtpRequestedResponse>(
      API_ENDPOINTS.AUTH.OTP_REQUEST,
      payload,
    );
    return response.data;
  },

  /** `POST /auth/otp/verify` returns tokens only; the profile comes from `GET /users/me`. */
  async login(credentials: OtpLoginRequest): Promise<AuthSession> {
    const response = await apiClient.post<TokenResponse>(
      API_ENDPOINTS.AUTH.OTP_VERIFY,
      credentials,
    );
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
};
