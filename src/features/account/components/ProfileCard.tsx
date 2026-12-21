import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import { useUpdateProfileMutation } from '@/features/account/hooks/useAccount';
import { type ProfileFormValues, profileSchema } from '@/features/account/schemas/account.schemas';
import type { AuthUser } from '@/types';
import { formatDate } from '@/utils/date.utils';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

export interface ProfileCardProps {
  user: AuthUser;
}

export function ProfileCard({ user }: ProfileCardProps) {
  const updateMutation = useUpdateProfileMutation();

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: user.full_name },
  });

  useEffect(() => {
    reset({ full_name: user.full_name });
  }, [reset, user.full_name]);

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await updateMutation.mutateAsync({ full_name: values.full_name });
    } catch (error: unknown) {
      applyApiFieldErrors(error, setError, ['full_name']);
    }
  };

  return (
    <Card title="Profile">
      <dl className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs font-medium text-[var(--color-text-muted)]">Email</dt>
          <dd className="mt-1 truncate text-sm text-[var(--color-text-primary)]">{user.email}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--color-text-muted)]">Status</dt>
          <dd className="mt-1 flex flex-wrap gap-1">
            {user.is_active ? (
              <StatusTag color="green">Active</StatusTag>
            ) : (
              <StatusTag color="red">Disabled</StatusTag>
            )}
            {user.is_verified ? <StatusTag color="blue">Verified</StatusTag> : null}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--color-text-muted)]">Member since</dt>
          <dd className="mt-1 text-sm text-[var(--color-text-primary)]">
            {formatDate(user.created_at)}
          </dd>
        </div>
      </dl>

      <ApiErrorAlert error={updateMutation.error} />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormInput
          control={control}
          name="full_name"
          label="Full name"
          autoComplete="name"
          required
        />
        <div className="flex justify-end">
          <Button
            variant="primary"
            htmlType="submit"
            disabled={!isDirty}
            loading={isSubmitting || updateMutation.isPending}
          >
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}
