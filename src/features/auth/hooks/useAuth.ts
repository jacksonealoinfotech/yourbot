import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { ROUTES } from '@/constants/route.constants';
import { authApi } from '@/features/auth/api/auth.api';
import { notify } from '@/services/notification.service';
import { useAuthStore } from '@/stores/auth.store';
import type { OtpLoginRequest, OtpRequest, RegisterRequest } from '@/types';

export function useRequestOtpMutation() {
  return useMutation({
    mutationFn: (payload: OtpRequest) => authApi.requestOtp(payload),
    meta: { suppressErrorToast: true },
  });
}

export function useLoginMutation() {
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation({
    mutationFn: (credentials: OtpLoginRequest) => authApi.login(credentials),
    meta: { suppressErrorToast: true },
    onSuccess: (session) => {
      setSession(session);
      notify.success(`Welcome back, ${session.user.full_name}`);
    },
  });
}

export function useRegisterMutation() {
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation({
    mutationFn: (payload: RegisterRequest) => authApi.register(payload),
    meta: { suppressErrorToast: true },
    onSuccess: (session) => {
      setSession(session);
      notify.success('Account created successfully');
    },
  });
}

export function useLogout() {
  const clearSession = useAuthStore((state) => state.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The local session is cleared regardless; the refresh token expires on its own.
    } finally {
      clearSession();
      queryClient.clear();
      notify.info('You have been signed out.');
      void navigate(ROUTES.LOGIN, { replace: true });
    }
  }, [clearSession, navigate, queryClient]);
}
