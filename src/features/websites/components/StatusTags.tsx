import { Ban } from 'lucide-react';

import { StatusTag, Tooltip } from '@/components/ui/OverlayAndDisplay';
import type {
  IndexingJobStatus,
  PageStatus,
  Website,
} from '@/features/websites/types/website.types';
import {
  JOB_STATUS_META,
  PAGE_STATUS_META,
  WEBSITE_STATUS_META,
} from '@/features/websites/utils/website.utils';

export function WebsiteStatusTag({
  website,
}: {
  website: Pick<Website, 'status' | 'is_suspended' | 'suspended_reason'>;
}) {
  const meta = WEBSITE_STATUS_META[website.status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusTag color={meta.color}>{meta.label}</StatusTag>
      {website.is_suspended ? (
        <Tooltip title={website.suspended_reason ?? 'Suspended by the platform'}>
          <StatusTag color="red" icon={<Ban className="mr-1 inline h-3 w-3" aria-hidden="true" />}>
            Suspended
            <span className="sr-only">
              {website.suspended_reason ? `: ${website.suspended_reason}` : ''}
            </span>
          </StatusTag>
        </Tooltip>
      ) : null}
    </span>
  );
}

export function JobStatusTag({ status }: { status: IndexingJobStatus }) {
  const meta = JOB_STATUS_META[status];
  return <StatusTag color={meta.color}>{meta.label}</StatusTag>;
}

export function PageStatusTag({ status }: { status: PageStatus }) {
  const meta = PAGE_STATUS_META[status];
  return <StatusTag color={meta.color}>{meta.label}</StatusTag>;
}
