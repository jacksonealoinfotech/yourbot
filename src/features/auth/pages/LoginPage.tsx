import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { isRateLimited, RateLimitAlert } from '@/components/feedback/RateLimitAlert';
import { FormField, FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { appConfig } from '@/config/app.config';
import { ROUTES } from '@/constants/route.constants';
import { useLoginMutation, useRequestOtpMutation } from '@/features/auth/hooks/useAuth';
import {
  LOGIN_CODE_LENGTH,
  type LoginCodeFormValues,
  loginCodeSchema,
  type LoginEmailFormValues,
  loginEmailSchema,
} from '@/features/auth/schemas/auth.schemas';
import { formatCountdown, useCountdown } from '@/hooks/useCountdown';

/** Wait before asking for another code, because a new code cancels the one on its way. */
const RESEND_WAIT_MS = 30_000;

interface SentCode {
  email: string;
  sentAtMs: number;
  expiresAtMs: number;
}

function toSentCode(email: string, expiresInSeconds: number): SentCode {
  const sentAtMs = Date.now();
  return { email, sentAtMs, expiresAtMs: sentAtMs + expiresInSeconds * 1000 };
}

function AuthError({ error, sinceMs }: { error: unknown; sinceMs: number }) {
  return isRateLimited(error) ? (
    <RateLimitAlert error={error} sinceMs={sinceMs} className="mb-5" />
  ) : (
    <ApiErrorAlert error={error} />
  );
}

function StepHeader({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--color-text-primary)]">
        {title}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{children}</p>
    </div>
  );
}

function EmailStep({
  initialEmail,
  onSent,
}: {
  initialEmail: string;
  onSent: (sent: SentCode) => void;
}) {
  const requestMutation = useRequestOtpMutation();
  const { control, handleSubmit } = useForm<LoginEmailFormValues>({
    resolver: zodResolver(loginEmailSchema),
    defaultValues: { email: initialEmail },
  });

  const onSubmit = async ({ email }: LoginEmailFormValues) => {
    try {
      const { expires_in } = await requestMutation.mutateAsync({ email });
      onSent(toSentCode(email, expires_in));
    } catch {
      // Rendered through requestMutation.error
    }
  };

  return (
    <>
      <StepHeader title="Sign in">
        Enter your email and we&apos;ll send you a {LOGIN_CODE_LENGTH}-digit code. No password
        needed.
      </StepHeader>

      <AuthError error={requestMutation.error} sinceMs={requestMutation.submittedAt} />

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

        <Button
          variant="primary"
          htmlType="submit"
          size="large"
          block
          loading={requestMutation.isPending}
        >
          Send code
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
    </>
  );
}

function CodeStep({
  sent,
  onResent,
  onChangeEmail,
}: {
  sent: SentCode;
  onResent: (sent: SentCode) => void;
  onChangeEmail: () => void;
}) {
  const { email } = sent;
  const loginMutation = useLoginMutation();
  const resendMutation = useRequestOtpMutation();
  const expiresIn = useCountdown(sent.expiresAtMs);
  const resendIn = useCountdown(sent.sentAtMs + RESEND_WAIT_MS);
  const isBusy = loginMutation.isPending || resendMutation.isPending;

  const { control, handleSubmit, reset, setFocus } = useForm<LoginCodeFormValues>({
    resolver: zodResolver(loginCodeSchema),
    defaultValues: { code: '' },
  });

  useEffect(() => {
    setFocus('code');
  }, [setFocus]);

  const onSubmit = async ({ code }: LoginCodeFormValues) => {
    resendMutation.reset();
    try {
      // On success PublicOnlyRoute returns the user to the page they originally asked for.
      await loginMutation.mutateAsync({ email, code });
    } catch {
      // Rendered through loginMutation.error
    }
  };

  const resend = async () => {
    loginMutation.reset();
    try {
      const { expires_in } = await resendMutation.mutateAsync({ email });
      reset();
      onResent(toSentCode(email, expires_in));
    } catch {
      // Rendered through resendMutation.error
    }
  };

  const failed = loginMutation.isError ? loginMutation : resendMutation;

  return (
    <>
      <StepHeader title="Enter your code">
        If <strong className="font-medium break-all">{email}</strong> has an account, we&apos;ve
        sent it a {LOGIN_CODE_LENGTH}-digit code. Check your spam folder if you don&apos;t see it.
      </StepHeader>

      <AuthError error={failed.error} sinceMs={failed.submittedAt} />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormField control={control} name="code" label="Code" required>
          {({ field, fieldId, hasError, describedBy }) => (
            <Input
              id={fieldId}
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={(event) => {
                // Pasted codes may contain spaces or dashes.
                field.onChange(event.target.value.replace(/\D/g, '').slice(0, LOGIN_CODE_LENGTH));
              }}
              onBlur={field.onBlur}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              prefix={
                <KeyRound className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              }
              status={hasError ? 'error' : undefined}
              aria-invalid={hasError}
              aria-describedby={describedBy}
              size="large"
            />
          )}
        </FormField>

        <p className="text-xs text-[var(--color-text-muted)]">
          {expiresIn > 0
            ? `The code expires in ${formatCountdown(expiresIn)}.`
            : 'The code has expired. Send a new one to sign in.'}
        </p>

        <Button
          variant="primary"
          htmlType="submit"
          size="large"
          block
          loading={loginMutation.isPending}
          disabled={resendMutation.isPending}
        >
          Sign in
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <Button variant="ghost" size="small" disabled={isBusy} onClick={onChangeEmail}>
          Use a different email
        </Button>
        <Button
          variant="ghost"
          size="small"
          loading={resendMutation.isPending}
          disabled={isBusy || resendIn > 0}
          onClick={() => void resend()}
        >
          {resendIn > 0 ? `Send a new code in ${formatCountdown(resendIn)}` : 'Send a new code'}
        </Button>
      </div>
    </>
  );
}

/** Passwordless sign-in: ask for the email, then for the code sent to it. */
export function LoginPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<SentCode | null>(null);

  return sent ? (
    <CodeStep
      sent={sent}
      onResent={setSent}
      onChangeEmail={() => {
        setEmail(sent.email);
        setSent(null);
      }}
    />
  ) : (
    <EmailStep initialEmail={email} onSent={setSent} />
  );
}
