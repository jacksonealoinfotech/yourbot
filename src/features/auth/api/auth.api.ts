import { API_ENDPOINTS } from '@/constants/api.constants';
import { apiClient, endSession } from '@/lib/axios';
import { logoutKey, logoutPending, sessionClient, withSessionLock } from '@/lib/session';
import { tokenService } from '@/services/token.service';
import type {
  AuthUser,
  OtpLoginRequest,
  OtpRequest,
  OtpRequestedResponse,
  RegisterRequest,
  RegisterResponse,
  TokenResponse,
} from '@/types';

function signIn<T>(operation: () => Promise<T>) {
  const generation = tokenService.generation;
  const check = () => {
    if (logoutPending() || tokenService.generation !== generation) throw new Error('Session ended');
  };
  return withSessionLock(async () => {
    check();
    const result = await operation();
    check();
    return result;
  });
}

export const authApi = {
  /** Emails a login code, replacing any earlier one. */
  async requestOtp(payload: OtpRequest): Promise<OtpRequestedResponse> {
    const response = await apiClient.post<OtpRequestedResponse>(
      API_ENDPOINTS.AUTH.OTP_REQUEST,
      payload,
    );
    return response.data;
  },

  /** `POST /auth/session/otp/verify` returns tokens only; the profile comes from `GET /users/me`. */
  async login(credentials: OtpLoginRequest): Promise<AuthUser> {
    const response = await signIn(() =>
      sessionClient.post<TokenResponse>(API_ENDPOINTS.AUTH.OTP_VERIFY, credentials),
    );
    const tokens = response.data;
    tokenService.setTokens(tokens);
    try {
      const user = await authApi.getCurrentUser();
      if (!tokenService.hasSession() || logoutPending()) throw new Error('Signed out');
      return user;
    } catch (error: unknown) {
      tokenService.clearTokens();
      throw error;
    }
  },

  async register(payload: RegisterRequest): Promise<AuthUser> {
    const response = await signIn(() =>
      sessionClient.post<RegisterResponse>(API_ENDPOINTS.AUTH.REGISTER, payload),
    );
    tokenService.setTokens(response.data.tokens);
    return response.data.user;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const response = await apiClient.get<AuthUser>(API_ENDPOINTS.USERS.ME);
    return response.data;
  },

  async logout(): Promise<void> {
    localStorage.setItem(logoutKey, crypto.randomUUID());
    endSession('logout');
    await withSessionLock(async () => {
      await sessionClient.post(API_ENDPOINTS.AUTH.LOGOUT);
      localStorage.removeItem(logoutKey);
    });
  },
};
