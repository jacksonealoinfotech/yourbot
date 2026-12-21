import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { appConfig } from '@/config/app.config';
import { ROUTES } from '@/constants/route.constants';
import { useLoginMutation } from '@/features/auth/hooks/useAuth';
import { type LoginFormValues, loginSchema } from '@/features/auth/schemas/auth.schemas';

export function LoginPage() {
  const loginMutation = useLoginMutation();

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      // On success PublicOnlyRoute returns the user to the page they originally asked for.
      await loginMutation.mutateAsync(values);
    } catch {
      // Rendered through loginMutation.error
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text-primary)]">
          Sign in
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Manage your website chatbots, keys and analytics.
        </p>
      </div>

      <ApiErrorAlert error={loginMutation.error} />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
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

        <FormInput
          control={control}
          name="password"
          type="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          prefix={<Lock className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />}
        />

        <Button
          variant="primary"
          htmlType="submit"
          size="large"
          block
          loading={isSubmitting || loginMutation.isPending}
        >
          Sign in
        </Button>
      </form>

      {appConfig.auth.enableRegistration ? (
        <p className="mt-6 text-center text-sm text-[var(--color-text-secondary)]">
          Don&apos;t have an account?{' '}
          <Link
            to={ROUTES.REGISTER}
            className="font-medium text-[var(--color-primary)] hover:underline"
          >
            Create account
          </Link>
        </p>
      ) : null}
    </div>
  );
}
