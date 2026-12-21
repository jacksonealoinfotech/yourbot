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

/** `TokenResponse` (`POST /auth/login`, `POST /auth/refresh`). */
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

/** `LoginRequest` */
export interface LoginRequest {
  email: string;
  password: string;
}

/** `RegisterRequest` */
export interface RegisterRequest {
  email: string;
  password: string;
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

/** `PasswordChangeRequest` */
export interface PasswordChangeRequest {
  current_password: string;
  new_password: string;
}

/** `UserUpdate` (`PATCH /users/me`). */
export interface UserUpdate {
  full_name?: string | null;
}
