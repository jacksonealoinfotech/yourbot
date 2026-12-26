import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface StatCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  subtitle?: string;
  /** Drawn along the bottom edge, e.g. a `Sparkline`. */
  chart?: ReactNode;
  className?: string;
}

export function StatCard({ title, value, icon, trend, subtitle, chart, className }: StatCardProps) {
  return (
    <div className={cn('surface relative flex h-full flex-col overflow-hidden p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[var(--color-text-muted)]">{title}</p>
          <p className="tabular-nums mt-2.5 text-[22px] leading-tight font-semibold sm:text-[28px] sm:leading-none tracking-tight text-[var(--color-text-primary)]">
            {value}
          </p>
        </div>
        {icon ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-subtle)] text-[var(--color-primary)] [&_svg]:h-4 [&_svg]:w-4">
            {icon}
          </div>
        ) : null}
      </div>

      {(trend ?? subtitle) ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {trend ? (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums',
                trend.isPositive
                  ? 'bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]'
                  : 'bg-[color-mix(in_srgb,var(--color-error)_12%,transparent)] text-[var(--color-error)]',
              )}
            >
              {trend.isPositive ? (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {trend.value}
            </span>
          ) : null}
          {subtitle ? <span className="text-[var(--color-text-muted)]">{subtitle}</span> : null}
        </div>
      ) : null}
      {chart ? <div className="-mx-5 mt-auto -mb-5 pt-4">{chart}</div> : null}
    </div>
  );
}
