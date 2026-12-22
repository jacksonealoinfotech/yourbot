import { Lightbulb } from 'lucide-react';

import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import type { FailureReason, FailureReasonStat } from '@/features/failures/types/failure.types';
import { isOwnerFixable, responsibilityMeta } from '@/features/failures/utils/failure.utils';
import { cn } from '@/lib/utils';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { formatNumber } from '@/utils/format.utils';

export interface FailureReasonCardsProps {
  reasons: readonly FailureReasonStat[];
  selected: FailureReason | null;
  onSelect: (reason: FailureReason | null) => void;
}

/**
 * One card per failure reason with what to do about it. Reasons the owner can fix come first
 * and stand out. A card toggles the table filter.
 */
export function FailureReasonCards({ reasons, selected, onSelect }: FailureReasonCardsProps) {
  const ordered = [...reasons].sort(
    (a, b) =>
      Number(isOwnerFixable(b.responsibility)) - Number(isOwnerFixable(a.responsibility)) ||
      b.count - a.count,
  );

  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-label="Failure reasons">
      {ordered.map((stat) => {
        const meta = responsibilityMeta(stat.responsibility);
        const fixable = isOwnerFixable(stat.responsibility);
        const isSelected = selected === stat.reason;
        return (
          <li key={stat.reason}>
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                onSelect(isSelected ? null : stat.reason);
              }}
              className={cn(
                'flex h-full w-full flex-col gap-2 rounded-lg border bg-[var(--color-bg-surface)] p-4 text-left transition-colors hover:border-[var(--color-primary)]',
                fixable
                  ? 'border-[var(--color-warning)] border-l-4'
                  : 'border-[var(--color-border)]',
                isSelected && 'ring-2 ring-[var(--color-primary)]',
              )}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="font-medium text-[var(--color-text-primary)]">{stat.title}</span>
                <span className="text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                  {formatNumber(stat.count)}
                </span>
              </span>
              <span>
                <StatusTag color={meta.color} className="m-0">
                  {meta.label}
                </StatusTag>
              </span>
              <span className="text-sm text-[var(--color-text-secondary)]">{stat.description}</span>
              <span className="flex gap-2 rounded-md bg-[var(--color-bg-muted)] p-2 text-sm text-[var(--color-text-primary)]">
                <Lightbulb
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]"
                  aria-hidden="true"
                />
                <span>
                  <span className="sr-only">What to do: </span>
                  {stat.hint}
                </span>
              </span>
              <span className="mt-auto text-xs text-[var(--color-text-muted)]">
                Last seen{' '}
                <time dateTime={stat.last_seen} title={formatDateTime(stat.last_seen)}>
                  {formatRelativeTime(stat.last_seen)}
                </time>
                {isSelected ? ' · Showing these calls below' : ' · Show these calls'}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
