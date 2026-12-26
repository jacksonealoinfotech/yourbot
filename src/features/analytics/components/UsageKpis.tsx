import type { UsageSummary } from '@/features/analytics/types/analytics.types';
import { formatDuration, formatNumber, formatPercent } from '@/utils/format.utils';

interface Kpi {
  label: string;
  value: string;
  detail?: string;
}

function share(part: number, total: number): string | undefined {
  return total > 0 ? `${formatPercent(part / total)} of requests` : undefined;
}

function kpisOf(summary: UsageSummary): Kpi[] {
  const total = summary.total_requests;
  return [
    { label: 'Total requests', value: formatNumber(total) },
    {
      label: 'Answered',
      value: formatNumber(summary.answered),
      detail: share(summary.answered, total),
    },
    {
      label: 'No answer',
      value: formatNumber(summary.no_answer),
      detail: share(summary.no_answer, total),
    },
    { label: 'Unique visitors', value: formatNumber(summary.unique_visitors) },
    { label: 'Unique IPs', value: formatNumber(summary.unique_ips) },
    { label: 'Conversations', value: formatNumber(summary.conversations) },
    {
      label: 'Cache hits',
      value: formatNumber(summary.cached_responses),
      detail: share(summary.cached_responses, total),
    },
    {
      label: 'Blocked',
      value: formatNumber(summary.blocked),
      detail: share(summary.blocked, total),
    },
    {
      label: 'Rate limited',
      value: formatNumber(summary.rate_limited),
      detail: share(summary.rate_limited, total),
    },
    { label: 'Errors', value: formatNumber(summary.errors), detail: share(summary.errors, total) },
    {
      label: 'Average response time',
      value: summary.avg_latency_ms === null ? '—' : formatDuration(summary.avg_latency_ms),
    },
  ];
}

/** What an owner looks at first; the rest is detail. */
const MAIN = new Set(['Total requests', 'Conversations', 'Unique visitors', 'Answered']);

/** The usage numbers as lists of tiles (`<dl>`, so each value keeps its label). */
export function UsageKpis({ summary }: { summary: UsageSummary }) {
  const kpis = kpisOf(summary);
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis
          .filter((kpi) => MAIN.has(kpi.label))
          .map((kpi) => (
            <div key={kpi.label} className="surface px-4 py-3.5">
              <dt className="text-[13px] font-medium text-[var(--color-text-muted)]">
                {kpi.label}
              </dt>
              <dd className="mt-1.5 text-[26px] leading-tight font-semibold tracking-tight tabular-nums text-[var(--color-text-primary)]">
                {kpi.value}
              </dd>
              {kpi.detail ? (
                <dd className="mt-0.5 text-xs text-[var(--color-text-muted)]">{kpi.detail}</dd>
              ) : null}
            </div>
          ))}
      </dl>
      <dl className="surface grid grid-cols-1 gap-x-8 px-4 py-2 sm:grid-cols-2 2xl:grid-cols-3">
        {kpis
          .filter((kpi) => !MAIN.has(kpi.label))
          .map((kpi) => (
            <div key={kpi.label} className="flex items-baseline gap-2 py-1.5 text-sm">
              <dt className="mr-auto text-[var(--color-text-secondary)]">{kpi.label}</dt>
              <dd className="font-semibold tabular-nums text-[var(--color-text-primary)]">
                {kpi.value}
              </dd>
              {kpi.detail ? (
                <dd className="text-xs text-[var(--color-text-muted)]">{kpi.detail}</dd>
              ) : null}
            </div>
          ))}
      </dl>
    </div>
  );
}
