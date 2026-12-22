import { Alert, Spin } from 'antd';
import { useEffect, useState } from 'react';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { isRateLimited, RateLimitAlert } from '@/components/feedback/RateLimitAlert';
import { HTTP_STATUS } from '@/constants/api.constants';
import { ExplainResult } from '@/features/chat/components/ExplainResult';
import type { ChatTestResponse } from '@/features/chat/types/chat.types';
import { getErrorRequestIdLabel, isApiError } from '@/utils/error.utils';

function ElapsedSeconds({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return <>{Math.max(0, Math.floor((now - since) / 1000))} s</>;
}

function ExplainError({ error, sinceMs }: { error: unknown; sinceMs: number }) {
  if (isRateLimited(error)) {
    return <RateLimitAlert error={error} sinceMs={sinceMs} />;
  }
  if (isApiError(error) && error.status === HTTP_STATUS.UNPROCESSABLE_ENTITY) {
    return (
      <div role="alert">
        <Alert
          type="error"
          showIcon
          title="That question is too long"
          description={`Shorten it and try again. ${error.message}`}
        />
      </div>
    );
  }
  if (isApiError(error) && error.status === HTTP_STATUS.BAD_GATEWAY) {
    // The message names the part that failed: "Embedding model: …", "Search index: …".
    return (
      <div role="alert">
        <Alert
          type="error"
          showIcon
          title="Part of the chatbot didn't respond"
          description={
            <>
              <p>{error.message}</p>
              <p className="text-xs">{getErrorRequestIdLabel(error)}</p>
            </>
          }
        />
      </div>
    );
  }
  return <ApiErrorAlert error={error} className="mb-0" />;
}

export interface ExplainPanelProps {
  websiteId: string;
  result: ChatTestResponse | undefined;
  error: unknown;
  isPending: boolean;
  submittedAt: number;
}

/** Explain mode's view: what the last test question did, or why it couldn't run. */
export function ExplainPanel({
  websiteId,
  result,
  error,
  isPending,
  submittedAt,
}: ExplainPanelProps) {
  if (isPending) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center" aria-busy="true">
        <Spin />
        <p className="text-sm text-[var(--color-text-primary)]">Asking and tracing the answer…</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          This usually takes 10 to 30 seconds. <ElapsedSeconds since={submittedAt} />
        </p>
      </div>
    );
  }
  if (error) {
    return <ExplainError error={error} sinceMs={submittedAt} />;
  }
  if (result) {
    return <ExplainResult result={result} websiteId={websiteId} />;
  }
  return (
    <p className="py-12 text-center text-sm text-[var(--color-text-muted)]">
      Ask a question to see which passages were found, what reached the AI, and why it answered the
      way it did. Nothing is saved or counted.
    </p>
  );
}
