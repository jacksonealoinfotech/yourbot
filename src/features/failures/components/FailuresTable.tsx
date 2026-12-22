import type { TableColumnsType } from 'antd';
import { Ban } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/data-display/DataTable';
import { Button } from '@/components/ui/Button';
import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { BlockDialog, type BlockTarget } from '@/features/blocks/components/BlockDialog';
import { useFailuresQuery } from '@/features/failures/hooks/useFailures';
import type { FailureEvent, FailureFilters } from '@/features/failures/types/failure.types';
import { isOwnerFixable } from '@/features/failures/utils/failure.utils';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

export interface FailuresTableProps {
  websiteId: string;
  filters: FailureFilters;
}

const Muted = () => <span className="text-[var(--color-text-muted)]">—</span>;

/** Failed calls, newest first. New failures arrive live on the first page. */
export function FailuresTable({ websiteId, filters }: FailuresTableProps) {
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const [blocking, setBlocking] = useState<BlockTarget | null>(null);
  const failuresQuery = useFailuresQuery(websiteId, { ...filters, page, page_size: pageSize });

  const columns: TableColumnsType<FailureEvent> = [
    {
      title: 'Time',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (value: string) => (
        <span className="whitespace-nowrap" title={formatDateTime(value)}>
          {formatRelativeTime(value)}
        </span>
      ),
    },
    {
      title: 'Reason',
      key: 'reason',
      render: (_value, event) => (
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{event.failure.title}</span>
          {isOwnerFixable(event.failure.responsibility) ? (
            <StatusTag color="gold" className="m-0">
              You can fix this
            </StatusTag>
          ) : null}
          {event.channel === 'playground' ? (
            <StatusTag color="purple" className="m-0">
              Playground
            </StatusTag>
          ) : null}
        </span>
      ),
    },
    {
      title: 'HTTP status',
      dataIndex: 'http_status',
      key: 'http_status',
      align: 'right',
      render: (value: number | null) => (value === null ? <Muted /> : <code>{value}</code>),
    },
    {
      title: 'Visitor',
      dataIndex: 'visitor_id',
      key: 'visitor_id',
      render: (value: string | null) =>
        value ? <code className="break-all text-xs">{value}</code> : <Muted />,
    },
    {
      title: 'IP address',
      dataIndex: 'ip_address',
      key: 'ip_address',
      render: (value: string | null) =>
        value ? <code className="text-xs">{value}</code> : <Muted />,
    },
    {
      title: 'Origin',
      dataIndex: 'origin',
      key: 'origin',
      // Shown as text, never as a link: it is whatever the caller sent.
      render: (value: string | null) =>
        value ? <span className="break-all text-xs">{value}</span> : <Muted />,
    },
    {
      title: <span className="sr-only">Actions</span>,
      key: 'actions',
      align: 'right',
      // Pinned, so the action stays in view when the table scrolls sideways.
      fixed: 'right',
      render: (_value, event) =>
        event.visitor_id || event.ip_address ? (
          <Button
            variant="ghost"
            size="small"
            danger
            aria-label={`Block ${event.visitor_id ?? event.ip_address ?? ''}`}
            icon={<Ban className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setBlocking({
                visitorId: event.visitor_id,
                ipAddresses: event.ip_address ? [event.ip_address] : [],
              });
            }}
          >
            Block
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <DataTable<FailureEvent>
        rowKey="id"
        columns={columns}
        dataSource={failuresQuery.data?.items ?? []}
        loading={failuresQuery.isPending || failuresQuery.isPlaceholderData}
        isError={failuresQuery.isError}
        errorMessage={failuresQuery.isError ? getSafeErrorMessage(failuresQuery.error) : undefined}
        onRetry={() => void failuresQuery.refetch()}
        pagination={failuresQuery.data?.meta}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        emptyTitle="No failed calls"
        emptyDescription={
          filters.reason
            ? 'No calls failed for this reason in the period.'
            : 'Every call in this period was answered or refused on purpose.'
        }
      />
      <BlockDialog
        websiteId={websiteId}
        open={blocking !== null}
        target={blocking}
        onClose={() => {
          setBlocking(null);
        }}
      />
    </>
  );
}
