import type { UserRole } from '@/constants/app.constants';

/** `UserResponse` (`GET /users/me`). */
export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

/** `TokenResponse` (`POST /auth/otp/verify`, `POST /auth/refresh`). */
export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  /** Access token lifetime in seconds. */
  expires_in: number;
}

export interface AuthSession {
  user: AuthUser;
  tokens: TokenResponse;
}

/** `OTPRequest`: asks for a login code by email. */
export interface OtpRequest {
  email: string;
}

/** `OTPRequestedResponse`: the same whether or not the email has an account. */
export interface OtpRequestedResponse {
  message: string;
  /** How long the code works, in seconds. */
  expires_in: number;
}

/** `OTPLoginRequest` */
export interface OtpLoginRequest {
  email: string;
  /** The 6-digit code from the email. */
  code: string;
}

/** `RegisterRequest`. Its optional password is not sent: owners sign in with an emailed code. */
export interface RegisterRequest {
  email: string;
  full_name: string;
}

/** `POST /auth/register` 201 body. */
export interface RegisterResponse {
  user: AuthUser;
  tokens: TokenResponse;
}

/** `RefreshTokenRequest` (`/auth/refresh`, `/auth/logout`). */
export interface RefreshTokenRequest {
  refresh_token: string;
}

/** `UserUpdate` (`PATCH /users/me`). */
export interface UserUpdate {
  full_name?: string | null;
}
