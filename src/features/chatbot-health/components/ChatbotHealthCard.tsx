import { RefreshCw } from 'lucide-react';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton, StatusTag } from '@/components/ui/OverlayAndDisplay';
import { HealthCheckList } from '@/features/chatbot-health/components/HealthCheckList';
import { useChatbotHealthQuery } from '@/features/chatbot-health/hooks/useChatbotHealth';
import { healthStatusMeta } from '@/features/chatbot-health/utils/chatbot-health.utils';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

/** "Is my chatbot working right now?", with each check and where to fix it. */
export function ChatbotHealthCard({ websiteId }: { websiteId: string }) {
  const query = useChatbotHealthQuery(websiteId);
  const health = query.data;

  return (
    <Card
      title="Chatbot health"
      extra={
        <Button
          variant="outline"
          size="small"
          icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          loading={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Check again
        </Button>
      }
    >
      {health ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-live="polite">
            <StatusTag color={healthStatusMeta(health.status).color}>
              {healthStatusMeta(health.status).label}
            </StatusTag>
            <p className="text-sm text-[var(--color-text-primary)]">{health.summary}</p>
          </div>
          <HealthCheckList checks={health.checks} websiteId={websiteId} />
          <p className="text-xs text-[var(--color-text-muted)]">
            Checked{' '}
            <time dateTime={health.checked_at} title={formatDateTime(health.checked_at)}>
              {formatRelativeTime(health.checked_at)}
            </time>
          </p>
          {query.isError ? (
            <p role="alert" className="text-xs text-[var(--color-error)]">
              The latest check failed: {getSafeErrorMessage(query.error)}
            </p>
          ) : null}
        </div>
      ) : query.isError ? (
        <ErrorState
          title="The health check could not run"
          description={getSafeErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
          className="py-6"
        />
      ) : (
        <div aria-busy="true">
          <p className="mb-2 text-sm text-[var(--color-text-secondary)]">Checking your chatbot…</p>
          <Skeleton paragraph={{ rows: 4 }} title={false} />
        </div>
      )}
    </Card>
  );
}
