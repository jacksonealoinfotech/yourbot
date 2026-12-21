import { Alert } from 'antd';

import type { IndexingJob } from '@/features/websites/types/website.types';
import { describeErrorValue } from '@/features/websites/utils/website.utils';
import { formatDateTime } from '@/utils/date.utils';

const MAX_SHOWN = 50;

export interface JobErrorsProps {
  job: IndexingJob;
}

/** The job's error message and per-page errors, all rendered as plain text. */
export function JobErrors({ job }: JobErrorsProps) {
  const details = job.error_details;
  if (!job.error_message && details.length === 0) {
    return null;
  }
  const shown = details.slice(0, MAX_SHOWN);

  return (
    <div className="space-y-3">
      {job.error_message ? (
        <Alert
          type={job.status === 'FAILED' ? 'error' : 'warning'}
          showIcon
          title={job.error_message}
        />
      ) : null}

      {shown.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-[var(--color-text-primary)]">
            Page errors ({details.length})
          </h3>
          <ul className="divide-y divide-[var(--color-border)] rounded-md border border-[var(--color-border)]">
            {shown.map((detail, index) => {
              const url = describeErrorValue(detail.url);
              const stage = describeErrorValue(detail.stage);
              const at = typeof detail.at === 'string' ? detail.at : null;
              return (
                <li key={`${url}-${String(index)}`} className="px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="break-all font-medium text-[var(--color-text-primary)]">
                      {url || 'Unknown page'}
                    </span>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {stage}
                      {stage && at ? ' · ' : ''}
                      {at ? formatDateTime(at) : ''}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-[var(--color-text-secondary)]">
                    {describeErrorValue(detail.error) || 'No details'}
                  </p>
                </li>
              );
            })}
          </ul>
          {details.length > MAX_SHOWN ? (
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              Showing the first {MAX_SHOWN} of {details.length} errors.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
