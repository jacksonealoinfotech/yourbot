import { Segmented } from 'antd';
import { X } from 'lucide-react';
import { useState } from 'react';

import { DailyTrendChart } from '@/components/charts/DailyTrendChart';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { PeriodSelect } from '@/features/analytics/components/PeriodSelect';
import {
  type AnalyticsPeriod,
  DEFAULT_ANALYTICS_PERIOD,
} from '@/features/analytics/types/analytics.types';
import type { ConversationChannel } from '@/features/chat/types/chat.types';
import { FailureReasonCards } from '@/features/failures/components/FailureReasonCards';
import { FailuresTable } from '@/features/failures/components/FailuresTable';
import { useFailureSummaryQuery } from '@/features/failures/hooks/useFailures';
import type { FailureReason, FailureSummary } from '@/features/failures/types/failure.types';
import { isOwnerFixable } from '@/features/failures/utils/failure.utils';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { formatNumber, formatPercent } from '@/utils/format.utils';
import { fillDailySeries } from '@/utils/series.utils';

type ChannelFilter = ConversationChannel | 'all';

const CHANNEL_OPTIONS: { label: string; value: ChannelFilter }[] = [
  { label: 'All calls', value: 'all' },
  { label: 'Visitors', value: 'widget' },
  { label: 'Playground', value: 'playground' },
];

const FAILURE_SERIES = [
  { key: 'failures', label: 'Failed calls', color: 'var(--color-chart-1)' },
] as const;
const FAILURE_KEYS = ['failures'] as const;

function SummaryNumbers({ summary }: { summary: FailureSummary }) {
  const fixable = summary.by_reason
    .filter((stat) => isOwnerFixable(stat.responsibility))
    .reduce((sum, stat) => sum + stat.count, 0);
  const items = [
    { label: 'Failure rate', value: formatPercent(summary.failure_rate) },
    { label: 'Failed calls', value: formatNumber(summary.total_failures) },
    { label: 'All calls', value: formatNumber(summary.total_requests) },
    { label: 'You can fix', value: formatNumber(fixable) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3"
        >
          <dt className="text-xs font-medium text-[var(--color-text-muted)]">{item.label}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums text-[var(--color-text-primary)]">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function FailuresTab() {
  const { website } = useWebsiteDetailContext();
  const [days, setDays] = useState<AnalyticsPeriod>(DEFAULT_ANALYTICS_PERIOD);
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const [reason, setReason] = useState<FailureReason | null>(null);
  const channelParam = channel === 'all' ? {} : { channel };
  const summaryQuery = useFailureSummaryQuery(website.id, { days, ...channelParam });
  const selectedTitle = summaryQuery.data?.by_reason.find((stat) => stat.reason === reason)?.title;
  const filters = { days, ...channelParam, ...(reason ? { reason } : {}) };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-[var(--color-text-secondary)]">
          Why chatbot calls failed and what to do about it. Reasons marked “You can fix this” need a
          change on your side, such as an API key or an allowed origin.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<ChannelFilter>
            aria-label="Show calls from"
            options={CHANNEL_OPTIONS}
            value={channel}
            onChange={(value) => {
              setChannel(value);
            }}
          />
          <PeriodSelect value={days} onChange={setDays} />
        </div>
      </div>

      {summaryQuery.isPending ? (
        <Skeleton paragraph={{ rows: 6 }} />
      ) : summaryQuery.isError ? (
        <ErrorState
          title="Couldn't load the failure summary"
          description={getSafeErrorMessage(summaryQuery.error)}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <div
          className={summaryQuery.isPlaceholderData ? 'space-y-4 opacity-60' : 'space-y-4'}
          aria-busy={summaryQuery.isPlaceholderData}
        >
          <SummaryNumbers summary={summaryQuery.data} />
          <Card title={`Failed calls per day (last ${days} days, UTC)`}>
            <DailyTrendChart
              title={`Failed calls per day, last ${days} days`}
              data={fillDailySeries(summaryQuery.data.daily, days, FAILURE_KEYS)}
              series={FAILURE_SERIES}
              kind="bar"
            />
          </Card>
          {summaryQuery.data.by_reason.length > 0 ? (
            <section aria-labelledby="failure-reasons-heading" className="space-y-3">
              <h2
                id="failure-reasons-heading"
                className="text-base font-semibold text-[var(--color-text-primary)]"
              >
                Reasons
              </h2>
              <FailureReasonCards
                reasons={summaryQuery.data.by_reason}
                selected={reason}
                onSelect={setReason}
              />
            </section>
          ) : null}
        </div>
      )}

      <Card
        title="Failed calls"
        extra={
          reason ? (
            <Button
              variant="outline"
              size="small"
              icon={<X className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                setReason(null);
              }}
            >
              {`Clear filter: ${selectedTitle ?? reason}`}
            </Button>
          ) : null
        }
      >
        <FailuresTable
          // A new filter starts the table on its first page.
          key={JSON.stringify(filters)}
          websiteId={website.id}
          filters={filters}
        />
      </Card>
    </div>
  );
}
