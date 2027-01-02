import { create } from 'zustand';

import type { UserRole } from '@/constants/app.constants';
import { tokenService } from '@/services/token.service';
import type { AuthSession, AuthUser } from '@/types';

export type AuthStatus = 'idle' | 'initializing' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  setInitializing: () => void;
  setSession: (session: AuthSession) => void;
  restoreUser: (user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'idle',

  setInitializing: () => {
    set({ status: 'initializing' });
  },

  setSession: (session) => {
    tokenService.setTokens(session.tokens);
    set({
      user: session.user,
      status: 'authenticated',
    });
  },

  restoreUser: (user) => {
    if (tokenService.hasSession()) set({ user, status: 'authenticated' });
  },
  setUser: (user) => {
    set({ user });
  },

  clearSession: () => {
    tokenService.clearTokens();
    set({
      user: null,
      status: 'unauthenticated',
    });
  },
}));

export const useAuthUser = () => useAuthStore((state) => state.user);
export const useAuthStatus = () => useAuthStore((state) => state.status);
export const useIsAuthenticated = () =>
  useAuthStore((state) => state.status === 'authenticated' && state.user !== null);

export function hasRequiredRole(user: AuthUser | null, allowedRoles?: UserRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }
  if (!user) {
    return false;
  }
  return allowedRoles.includes(user.role);
}
