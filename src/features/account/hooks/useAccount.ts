import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { accountApi } from '@/features/account/api/account.api';
import { notify } from '@/services/notification.service';
import { useAuthStore } from '@/stores/auth.store';
import type { AuthUser, UserUpdate } from '@/types';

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
