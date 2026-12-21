import { Progress } from 'antd';

import { JobStatusTag } from '@/features/websites/components/StatusTags';
import type { IndexingJob } from '@/features/websites/types/website.types';
import {
  estimateJobProgress,
  formatDuration,
  isJobActive,
} from '@/features/websites/utils/website.utils';
import { formatDateTime } from '@/utils/date.utils';

const numberFormatter = new Intl.NumberFormat();

function progressStatus(job: IndexingJob): 'active' | 'success' | 'exception' | 'normal' {
  if (isJobActive(job)) {
    return 'active';
  }
  if (job.status === 'COMPLETED') {
    return 'success';
  }
  if (job.status === 'FAILED') {
    return 'exception';
  }
  return 'normal';
}

export interface JobProgressProps {
  job: IndexingJob;
}

/** Progress bar, stage and counts of one indexing job. */
export function JobProgress({ job }: JobProgressProps) {
  const percent = estimateJobProgress(job);
  const active = isJobActive(job);
  const counts: { label: string; value: number }[] = [
    { label: 'Discovered', value: job.total_pages_discovered },
    { label: 'Crawled', value: job.pages_crawled },
    { label: 'Processed', value: job.pages_processed },
    { label: 'Unchanged', value: job.pages_unchanged },
    { label: 'Failed', value: job.pages_failed },
    { label: 'Chunks', value: job.chunks_indexed },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <JobStatusTag status={job.status} />
          <span className="text-sm text-[var(--color-text-secondary)]">
            {job.job_type === 'reindex' ? 'Refresh' : 'Initial crawl'}
          </span>
        </div>
        <span className="text-xs text-[var(--color-text-muted)]">
          {job.started_at ? `Started ${formatDateTime(job.started_at)}` : 'Waiting to start'}
          {job.started_at ? ` · ${formatDuration(job.started_at, job.completed_at)}` : ''}
        </span>
      </div>

      <div>
        <Progress
          percent={percent}
          status={progressStatus(job)}
          aria-label="Indexing progress"
          aria-valuetext={`${percent}%`}
        />
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]" aria-live="polite">
          {active
            ? (job.current_stage ?? 'Queued: waiting for a worker')
            : job.completed_at
              ? `Finished ${formatDateTime(job.completed_at)}`
              : null}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {counts.map((count) => (
          <div
            key={count.label}
            className="rounded-md border border-[var(--color-border)] px-3 py-2"
          >
            <dt className="text-xs text-[var(--color-text-muted)]">{count.label}</dt>
            <dd className="text-base font-semibold text-[var(--color-text-primary)]">
              {numberFormatter.format(count.value)}
            </dd>
          </div>
        ))}
      </dl>

      {job.attempt_count > 1 ? (
        <p className="text-xs text-[var(--color-text-muted)]">
          Attempt {job.attempt_count} of {job.max_attempts}
        </p>
      ) : null}
    </div>
  );
}
