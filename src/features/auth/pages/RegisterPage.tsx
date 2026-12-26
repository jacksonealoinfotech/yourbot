import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { appConfig } from '@/config/app.config';
import { API_ERROR_CODES } from '@/constants/api.constants';
import { ROUTES } from '@/constants/route.constants';
import { useRegisterMutation } from '@/features/auth/hooks/useAuth';
import { type RegisterFormValues, registerSchema } from '@/features/auth/schemas/auth.schemas';
import { normalizeApiError } from '@/utils/error.utils';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

const SERVER_FIELDS = ['full_name', 'email'] as const;

export function RegisterPage() {
  const registerMutation = useRegisterMutation();

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      email: '',
    },
  });

  if (!appConfig.auth.enableRegistration) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--color-text-primary)]">
          Registration disabled
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          New accounts cannot be created right now.
        </p>
        <Link to={ROUTES.LOGIN} className="inline-block">
          <Button variant="primary">Back to sign in</Button>
        </Link>
      </div>
    );
  }

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      await registerMutation.mutateAsync({
        full_name: values.full_name,
        email: values.email,
      });
      // On success PublicOnlyRoute moves the new user into the app.
    } catch (error: unknown) {
      if (normalizeApiError(error).code === API_ERROR_CODES.RESOURCE_CONFLICT) {
        setError('email', { type: 'server', message: normalizeApiError(error).message });
        return;
      }
      applyApiFieldErrors(error, setError, SERVER_FIELDS);
    }
  };

  const showAlert =
    registerMutation.isError &&
    normalizeApiError(registerMutation.error).code !== API_ERROR_CODES.RESOURCE_CONFLICT;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--color-text-primary)]">
          Create an account
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Add your website and get an AI chatbot that answers from its content. No password needed:
          you sign in with a code sent to your email.
        </p>
      </div>

      {showAlert ? <ApiErrorAlert error={registerMutation.error} /> : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormInput
          control={control}
          name="full_name"
          label="Full name"
          placeholder="Alex Morgan"
          autoComplete="name"
          required
          prefix={<User className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />}
        />

        <FormInput
          control={control}
          name="email"
          type="email"
          label="Email address"
          placeholder="name@company.com"
          autoComplete="email"
          required
          prefix={<Mail className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />}
        />

        <Button
          variant="primary"
          htmlType="submit"
          size="large"
          block
          loading={isSubmitting || registerMutation.isPending}
        >
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--color-text-secondary)]">
        Already have an account?{' '}
        <Link to={ROUTES.LOGIN} className="font-medium text-[var(--color-primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
