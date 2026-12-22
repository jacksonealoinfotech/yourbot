import { Alert } from 'antd';

import { HTTP_STATUS } from '@/constants/api.constants';
import { formatCountdown, useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/utils';
import { isApiError, normalizeApiError } from '@/utils/error.utils';

export function isRateLimited(error: unknown): boolean {
  return isApiError(error) && error.status === HTTP_STATUS.TOO_MANY_REQUESTS;
}

/**
 * Seconds left before a rate-limited request may be retried. The wait comes from
 * `retry_after_seconds` or a readable `Retry-After` header, counted from `sinceMs` (when the
 * request was sent). Returns 0 when the server gave no wait.
 */
export function useRateLimitCountdown(error: unknown, sinceMs: number): number {
  const seconds = isRateLimited(error) ? normalizeApiError(error).retryAfterSeconds : undefined;
  return useCountdown(seconds === undefined ? null : sinceMs + seconds * 1000);
}

export interface RateLimitAlertProps {
  error: unknown;
  /** When the refused request was sent (`mutation.submittedAt`). */
  sinceMs: number;
  className?: string;
}

/** A 429 with the server's message and how long to wait (a minute when the server doesn't say). */
export function RateLimitAlert({ error, sinceMs, className }: RateLimitAlertProps) {
  const secondsLeft = useRateLimitCountdown(error, sinceMs);
  const apiError = normalizeApiError(error);
  const knowsWait = apiError.retryAfterSeconds !== undefined;
  let wait: string;
  if (knowsWait) {
    wait =
      secondsLeft > 0
        ? `You can try again in ${formatCountdown(secondsLeft)}.`
        : 'You can try again now.';
  } else {
    wait = /minute/i.test(apiError.message) ? '' : 'Try again in a minute.';
  }
  return (
    <div role="alert" className={cn(className)}>
      <Alert type="warning" showIcon title={apiError.message} description={wait || undefined} />
    </div>
  );
}
