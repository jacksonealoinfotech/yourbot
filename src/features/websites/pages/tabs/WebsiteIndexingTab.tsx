import type { TableColumnsType } from 'antd';
import { useState } from 'react';

import { DataTable } from '@/components/data-display/DataTable';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { JobErrors } from '@/features/websites/components/JobErrors';
import { JobProgress } from '@/features/websites/components/JobProgress';
import { JobStatusTag } from '@/features/websites/components/StatusTags';
import { useWebsiteJobsQuery } from '@/features/websites/hooks/useWebsites';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { IndexingJob } from '@/features/websites/types/website.types';
import { formatDuration } from '@/features/websites/utils/website.utils';
import { formatDateTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { paginateLocally } from '@/utils/pagination.utils';

const numberFormatter = new Intl.NumberFormat();

const columns: TableColumnsType<IndexingJob> = [
  {
    title: 'Started',
    key: 'created_at',
    render: (_value, job) => formatDateTime(job.started_at ?? job.created_at),
  },
  {
    title: 'Type',
    dataIndex: 'job_type',
    key: 'job_type',
    render: (value: IndexingJob['job_type']) => (value === 'reindex' ? 'Refresh' : 'Initial crawl'),
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: (value: IndexingJob['status']) => <JobStatusTag status={value} />,
  },
  {
    title: 'Pages',
    key: 'pages',
    align: 'right',
    render: (_value, job) =>
      `${numberFormatter.format(job.pages_processed)} / ${numberFormatter.format(job.pages_crawled)}`,
  },
  {
    title: 'Failed',
    dataIndex: 'pages_failed',
    key: 'pages_failed',
    align: 'right',
    render: (value: number) => numberFormatter.format(value),
  },
  {
    title: 'Chunks',
    dataIndex: 'chunks_indexed',
    key: 'chunks_indexed',
    align: 'right',
    render: (value: number) => numberFormatter.format(value),
  },
  {
    title: 'Duration',
    key: 'duration',
    render: (_value, job) => formatDuration(job.started_at, job.completed_at),
  },
];

function renderJobErrors(job: IndexingJob) {
  return <JobErrors job={job} />;
}

function hasErrors(job: IndexingJob): boolean {
  return Boolean(job.error_message) || job.error_details.length > 0;
}

export function WebsiteIndexingTab() {
  const { website, latestJob, statusQuery } = useWebsiteDetailContext();
  const jobsQuery = useWebsiteJobsQuery(website.id);
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const jobs = paginateLocally(jobsQuery.data ?? [], page, pageSize);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Indexing"
        description="How your chatbot reads your website. Use Refresh above after you change your content."
      />
      <Card title="Current job">
        {statusQuery.isPending ? (
          <Skeleton paragraph={{ rows: 3 }} />
        ) : statusQuery.isError ? (
          <ErrorState
            title="Couldn't load the indexing status"
            description={getSafeErrorMessage(statusQuery.error)}
            onRetry={() => void statusQuery.refetch()}
          />
        ) : latestJob ? (
          <div className="space-y-5">
            <JobProgress job={latestJob} />
            <JobErrors job={latestJob} />
          </div>
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">No indexing job yet.</p>
        )}
      </Card>

      <section aria-labelledby="job-history-heading" className="space-y-3">
        <h2
          id="job-history-heading"
          className="text-base font-semibold text-[var(--color-text-primary)]"
        >
          Job history
        </h2>
        <DataTable<IndexingJob>
          rowKey="id"
          columns={columns}
          dataSource={jobs.items}
          loading={jobsQuery.isPending}
          isError={jobsQuery.isError}
          errorMessage={jobsQuery.isError ? getSafeErrorMessage(jobsQuery.error) : undefined}
          onRetry={() => void jobsQuery.refetch()}
          pagination={jobs.meta}
          onPageChange={(nextPage, nextPageSize) => {
            setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
            setPageSize(nextPageSize);
          }}
          emptyTitle="No jobs yet"
          emptyDescription="Indexing jobs appear here once they start."
          expandable={{
            rowExpandable: hasErrors,
            expandedRowRender: renderJobErrors,
          }}
        />
        <p className="text-xs text-[var(--color-text-muted)]">Shows the 20 most recent jobs.</p>
      </section>
    </div>
  );
}
