import { useState } from 'react';

import { DailyTrendChart } from '@/components/charts/DailyTrendChart';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { PeriodSelect } from '@/features/analytics/components/PeriodSelect';
import { TopVisitorsTable } from '@/features/analytics/components/TopVisitorsTable';
import { UsageKpis } from '@/features/analytics/components/UsageKpis';
import { useUsageSummaryQuery } from '@/features/analytics/hooks/useAnalytics';
import {
  type AnalyticsPeriod,
  DEFAULT_ANALYTICS_PERIOD,
} from '@/features/analytics/types/analytics.types';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { fillDailySeries } from '@/utils/series.utils';

const DAILY_SERIES = [
  { key: 'requests', label: 'Requests', color: 'var(--color-chart-1)' },
  { key: 'unique_visitors', label: 'Unique visitors', color: 'var(--color-chart-2)' },
] as const;
const DAILY_KEYS = DAILY_SERIES.map((series) => series.key);

export function AnalyticsTab() {
  const { website } = useWebsiteDetailContext();
  const [days, setDays] = useState<AnalyticsPeriod>(DEFAULT_ANALYTICS_PERIOD);
  const summaryQuery = useUsageSummaryQuery(website.id, days);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-[var(--color-text-secondary)]">
          Chatbot requests from visitors on your website. Your own playground tests are not counted.
          Updates live.
        </p>
        <PeriodSelect value={days} onChange={setDays} />
      </div>

      {summaryQuery.isPending ? (
        <Skeleton paragraph={{ rows: 6 }} />
      ) : summaryQuery.isError ? (
        <ErrorState
          title="Couldn't load the analytics"
          description={getSafeErrorMessage(summaryQuery.error)}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <div
          className={summaryQuery.isPlaceholderData ? 'space-y-4 opacity-60' : 'space-y-4'}
          aria-busy={summaryQuery.isPlaceholderData}
        >
          <UsageKpis summary={summaryQuery.data} />
          <Card title={`Daily requests (last ${days} days, UTC)`}>
            <DailyTrendChart
              title={`Daily requests and unique visitors, last ${days} days`}
              data={fillDailySeries(summaryQuery.data.daily, days, DAILY_KEYS)}
              series={DAILY_SERIES}
            />
          </Card>
        </div>
      )}

      <Card title="Top visitors">
        <p className="mb-4 text-sm text-[var(--color-text-secondary)]">
          Visitors ranked by requests in the same period. Block anyone who abuses your chatbot.
        </p>
        {/* A new period starts the table on its first page. */}
        <TopVisitorsTable key={days} websiteId={website.id} days={days} />
      </Card>
    </div>
  );
}
