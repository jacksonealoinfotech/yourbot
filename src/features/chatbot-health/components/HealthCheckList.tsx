import { CircleAlert, CircleCheck, CircleHelp, CircleX } from 'lucide-react';
import { Link } from 'react-router-dom';

import { websitePath } from '@/constants/route.constants';
import type { HealthCheck } from '@/features/chatbot-health/types/chatbot-health.types';
import {
  checkScreen,
  type CheckTone,
  checkTone,
} from '@/features/chatbot-health/utils/chatbot-health.utils';
import { cn } from '@/lib/utils';

const TONE: Record<CheckTone, { icon: typeof CircleCheck; className: string; label: string }> = {
  ok: { icon: CircleCheck, className: 'text-[var(--color-success)]', label: 'OK' },
  warning: { icon: CircleAlert, className: 'text-[var(--color-warning)]', label: 'Warning' },
  error: { icon: CircleX, className: 'text-[var(--color-error)]', label: 'Problem' },
  unknown: { icon: CircleHelp, className: 'text-[var(--color-text-muted)]', label: 'Unknown' },
};

export interface HealthCheckListProps {
  checks: HealthCheck[];
  /** When set, hints link to the screen where the owner fixes the problem. */
  websiteId?: string;
  className?: string;
  label?: string;
}

/** Any list of checks, whatever their names: status icon, message, and a hint when there is one. */
export function HealthCheckList({
  checks,
  websiteId,
  className,
  label = 'Checks',
}: HealthCheckListProps) {
  return (
    <ul className={cn('divide-y divide-[var(--color-border)]', className)} aria-label={label}>
      {checks.map((check) => {
        const tone = TONE[checkTone(check.status)];
        const Icon = tone.icon;
        const screen = websiteId && check.status !== 'ok' ? checkScreen(check.name) : undefined;
        return (
          <li key={check.name} className="flex gap-3 py-2.5">
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone.className)} aria-hidden="true" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-[var(--color-text-primary)]">
                <span className="font-medium">{check.name}</span>
                <span className="sr-only"> ({tone.label})</span>
                <span className="text-[var(--color-text-secondary)]">: {check.message}</span>
              </p>
              {check.hint ? (
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  {check.hint}
                  {screen && websiteId ? (
                    <>
                      {' '}
                      <Link
                        to={websitePath(websiteId, screen.tab)}
                        className="font-medium text-[var(--color-primary)] hover:underline"
                      >
                        {screen.label}
                      </Link>
                    </>
                  ) : null}
                </p>
              ) : screen && websiteId ? (
                <Link
                  to={websitePath(websiteId, screen.tab)}
                  className="mt-0.5 inline-block text-xs font-medium text-[var(--color-primary)] hover:underline"
                >
                  {screen.label}
                </Link>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
