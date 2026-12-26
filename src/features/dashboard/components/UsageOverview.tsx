import { useState } from 'react';

import { DailyTrendChart } from '@/components/charts/DailyTrendChart';
import { Sparkline } from '@/components/charts/Sparkline';
import { StatCard } from '@/components/data-display/StatCard';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { PeriodSelect } from '@/features/analytics/components/PeriodSelect';
import { useUsageSummaryQuery } from '@/features/analytics/hooks/useAnalytics';
import {
  type AnalyticsPeriod,
  DEFAULT_ANALYTICS_PERIOD,
} from '@/features/analytics/types/analytics.types';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { formatNumber, formatPercent } from '@/utils/format.utils';
import { fillDailySeries } from '@/utils/series.utils';

const SERIES = [
  { key: 'requests', label: 'Messages', color: 'var(--color-chart-1)' },
  { key: 'unique_visitors', label: 'Visitors', color: 'var(--color-chart-2)' },
] as const;
const KEYS = SERIES.map((series) => series.key);

/** Visitor traffic of one website, from the analytics endpoint. */
export function UsageOverview({ websiteId }: { websiteId: string }) {
  const [days, setDays] = useState<AnalyticsPeriod>(DEFAULT_ANALYTICS_PERIOD);
  const query = useUsageSummaryQuery(websiteId, days);
  const summary = query.data;

  let content;
  if (summary) {
    const daily = fillDailySeries(summary.daily, days, KEYS);
    const replies = summary.answered + summary.no_answer;
    content = (
      <div
        className={query.isPlaceholderData ? 'space-y-4 opacity-60' : 'space-y-4'}
        aria-busy={query.isPlaceholderData}
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            title="Conversations"
            value={formatNumber(summary.conversations)}
            subtitle={`Last ${String(days)} days`}
          />
          <StatCard
            title="Messages"
            value={formatNumber(summary.total_requests)}
            chart={
              <Sparkline values={daily.map((day) => day.requests)} className="block h-10 w-full" />
            }
          />
          <StatCard
            title="Visitors"
            value={formatNumber(summary.unique_visitors)}
            chart={
              <Sparkline
                values={daily.map((day) => day.unique_visitors)}
                color="var(--color-chart-2)"
                className="block h-10 w-full"
              />
            }
          />
          <StatCard
            title="Answered"
            value={replies > 0 ? formatPercent(summary.answered / replies) : '—'}
            subtitle={
              replies > 0
                ? `${formatNumber(summary.no_answer)} without an answer`
                : 'No questions yet'
            }
          />
        </div>
        <Card title="Activity">
          {summary.total_requests === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--color-text-muted)]">
              No visitor messages in this period. Your daily activity appears here.
            </p>
          ) : (
            <DailyTrendChart
              title={`Daily messages and visitors, last ${String(days)} days`}
              data={daily}
              series={SERIES}
              height={240}
            />
          )}
        </Card>
      </div>
    );
  } else if (query.isError) {
    content = (
      <ErrorState
        title="Couldn't load your usage"
        description={getSafeErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  } else {
    content = <Skeleton paragraph={{ rows: 8 }} />;
  }

  return (
    <section aria-label="Usage" className="space-y-4">
      <SectionHeader
        title="Usage"
        description="Visitor chats on your website, without your own tests."
        actions={<PeriodSelect value={days} onChange={setDays} />}
      />
      {content}
    </section>
  );
}
