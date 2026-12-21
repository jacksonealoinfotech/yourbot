import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { API_ERROR_CODES } from '@/constants/api.constants';
import { useChangePasswordMutation } from '@/features/account/hooks/useAccount';
import {
  type ChangePasswordFormValues,
  changePasswordSchema,
} from '@/features/account/schemas/account.schemas';
import { normalizeApiError } from '@/utils/error.utils';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

const EMPTY_VALUES: ChangePasswordFormValues = {
  current_password: '',
  new_password: '',
  confirmPassword: '',
};

export interface ChangePasswordCardProps {
  email: string;
}

export function ChangePasswordCard({ email }: ChangePasswordCardProps) {
  const changeMutation = useChangePasswordMutation();

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY_VALUES,
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    try {
      await changeMutation.mutateAsync({
        email,
        current_password: values.current_password,
        new_password: values.new_password,
      });
      reset(EMPTY_VALUES);
    } catch (error: unknown) {
      const apiError = normalizeApiError(error);
      // A wrong current password comes back as 401 AUTHENTICATION_FAILED.
      if (apiError.code === API_ERROR_CODES.AUTHENTICATION_FAILED) {
        setError('current_password', { type: 'server', message: apiError.message });
        return;
      }
      applyApiFieldErrors(error, setError, ['current_password', 'new_password']);
    }
  };

  const showAlert =
    changeMutation.isError &&
    normalizeApiError(changeMutation.error).code !== API_ERROR_CODES.AUTHENTICATION_FAILED;

  return (
    <Card title="Change password">
      <p className="mb-4 text-sm text-[var(--color-text-secondary)]">
        Changing your password signs you out everywhere else.
      </p>

      {showAlert ? <ApiErrorAlert error={changeMutation.error} /> : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Lets password managers associate the new password with this account. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <FormInput
          control={control}
          name="current_password"
          type="password"
          label="Current password"
          autoComplete="current-password"
          required
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            control={control}
            name="new_password"
            type="password"
            label="New password"
            autoComplete="new-password"
            hint="Use 8 to 128 characters."
            required
          />
          <FormInput
            control={control}
            name="confirmPassword"
            type="password"
            label="Confirm new password"
            autoComplete="new-password"
            required
          />
        </div>
        <div className="flex justify-end">
          <Button
            variant="primary"
            htmlType="submit"
            loading={isSubmitting || changeMutation.isPending}
          >
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}
