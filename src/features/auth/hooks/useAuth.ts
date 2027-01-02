import { useMutation } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { ROUTES } from '@/constants/route.constants';
import { authApi } from '@/features/auth/api/auth.api';
import { notify } from '@/services/notification.service';
import { useAuthStore } from '@/stores/auth.store';
import type { OtpLoginRequest, OtpRequest, RegisterRequest } from '@/types';
import { getSafeErrorMessage } from '@/utils/error.utils';

export function useRequestOtpMutation() {
  return useMutation({
    mutationFn: (payload: OtpRequest) => authApi.requestOtp(payload),
    meta: { suppressErrorToast: true },
  });
}

export function useLoginMutation() {
  const restoreUser = useAuthStore((state) => state.restoreUser);

  return useMutation({
    mutationFn: (credentials: OtpLoginRequest) => authApi.login(credentials),
    meta: { suppressErrorToast: true },
    onSuccess: (user) => {
      restoreUser(user);
      notify.success(`Welcome back, ${user.full_name}`);
    },
  });
}

export function useRegisterMutation() {
  const restoreUser = useAuthStore((state) => state.restoreUser);

  return useMutation({
    mutationFn: (payload: RegisterRequest) => authApi.register(payload),
    meta: { suppressErrorToast: true },
    onSuccess: (user) => {
      restoreUser(user);
      notify.success('Account created successfully');
    },
  });
}

export function useLogout() {
  const navigate = useNavigate();

  return useCallback(async () => {
    const request = authApi.logout();
    void navigate(ROUTES.LOGIN, { replace: true });
    try {
      await request;
      notify.info('You have been signed out.');
    } catch (error) {
      reportLogoutFailure(error);
    }
  }, [navigate]);
}

function retryLogout() {
  void authApi.logout().catch(reportLogoutFailure);
}

export function reportLogoutFailure(error: unknown) {
  toast.error('Server sign-out failed', {
    closeButton: false,
    duration: Infinity,
    dismissible: false,
    description: getSafeErrorMessage(error),
    action: {
      label: 'Retry',
      onClick: retryLogout,
    },
  });
}
