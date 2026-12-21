import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { accountApi } from '@/features/account/api/account.api';
import { authApi } from '@/features/auth/api/auth.api';
import { notify } from '@/services/notification.service';
import { useAuthStore } from '@/stores/auth.store';
import type { AuthUser, PasswordChangeRequest, UserUpdate } from '@/types';

export const accountKeys = {
  all: ['account'] as const,
  profile: () => [...accountKeys.all, 'profile'] as const,
};

export function useProfileQuery() {
  const setUser = useAuthStore((state) => state.setUser);

  return useQuery({
    queryKey: accountKeys.profile(),
    queryFn: async () => {
      const user = await accountApi.getProfile();
      setUser(user);
      return user;
    },
  });
}

export function useUpdateProfileMutation() {
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UserUpdate) => accountApi.updateProfile(payload),
    meta: { suppressErrorToast: true },
    onSuccess: (user: AuthUser) => {
      setUser(user);
      queryClient.setQueryData(accountKeys.profile(), user);
      notify.success('Profile updated');
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: async ({ email, ...payload }: PasswordChangeRequest & { email: string }) => {
      await authApi.changePassword(payload);
      // The backend revokes every refresh token of the account, this tab's included.
      // Sign this tab in again with the new password so it keeps working past the access token.
      try {
        await authApi.reauthenticate({ email, password: payload.new_password });
        return { reauthenticated: true };
      } catch {
        return { reauthenticated: false };
      }
    },
    meta: { suppressErrorToast: true },
    onSuccess: ({ reauthenticated }) => {
      if (reauthenticated) {
        notify.success('Password changed', 'Your other sessions have been signed out.');
      } else {
        notify.warning(
          'Password changed',
          'All sessions were signed out. You will be asked to sign in again shortly.',
        );
      }
    },
  });
}
