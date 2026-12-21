import { Alert } from 'antd';

import { cn } from '@/lib/utils';
import { getErrorRequestIdLabel, getSafeErrorMessage } from '@/utils/error.utils';

export interface ApiErrorAlertProps {
  error: unknown;
  /** Overrides the backend message, for example with a friendlier explanation. */
  title?: string;
  className?: string;
}

/** Inline error for forms and panels: the backend message plus its request ID for support. */
export function ApiErrorAlert({ error, title, className }: ApiErrorAlertProps) {
  if (!error) {
    return null;
  }
  return (
    <div role="alert" className={cn('mb-5', className)}>
      <Alert
        type="error"
        showIcon
        title={title ?? getSafeErrorMessage(error)}
        description={getErrorRequestIdLabel(error)}
      />
    </div>
  );
}
