import type { TableColumnsType } from 'antd';
import { Ban } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/data-display/DataTable';
import { Button } from '@/components/ui/Button';
import { StatusTag, Tooltip } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { useVisitorsQuery } from '@/features/analytics/hooks/useAnalytics';
import type { VisitorStats } from '@/features/analytics/types/analytics.types';
import { BlockDialog, type BlockTarget } from '@/features/blocks/components/BlockDialog';
import { useBlocksQuery, useDeleteBlockMutation } from '@/features/blocks/hooks/useBlocks';
import { blocksForVisitor } from '@/features/blocks/utils/block.utils';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { formatNumber } from '@/utils/format.utils';

export interface TopVisitorsTableProps {
  websiteId: string;
  days: number;
}

export function TopVisitorsTable({ websiteId, days }: TopVisitorsTableProps) {
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const [blocking, setBlocking] = useState<BlockTarget | null>(null);
  const [unblockingKey, setUnblockingKey] = useState<string | null>(null);
  const visitorsQuery = useVisitorsQuery(websiteId, { days, page, page_size: pageSize });
  // The blocks behind `is_blocked`, so a blocked row can be unblocked from here.
  const blocksQuery = useBlocksQuery(websiteId);
  const unblockMutation = useDeleteBlockMutation(websiteId);

  const unblock = async (visitor: VisitorStats) => {
    setUnblockingKey(visitor.visitor_key);
    try {
      for (const block of blocksForVisitor(blocksQuery.data ?? [], visitor)) {
        // One at a time, so each optimistic update can be rolled back on its own.
        // oxlint-disable-next-line no-await-in-loop
        await unblockMutation.mutateAsync(block);
      }
    } catch {
      // The global error toast reports it.
    } finally {
      setUnblockingKey(null);
    }
  };

  const columns: TableColumnsType<VisitorStats> = [
    {
      title: 'Visitor',
      key: 'visitor',
      render: (_value, visitor) => (
        <div className="flex flex-wrap items-center gap-2">
          {visitor.visitor_id ? (
            <code className="break-all text-xs">{visitor.visitor_id}</code>
          ) : (
            <span className="text-[var(--color-text-muted)]">No visitor ID</span>
          )}
          {visitor.is_blocked ? (
            <StatusTag color="red" className="m-0">
              Blocked
            </StatusTag>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Requests',
      dataIndex: 'requests',
      key: 'requests',
      align: 'right',
      render: (value: number) => formatNumber(value),
    },
    {
      title: 'Blocked requests',
      dataIndex: 'blocked_requests',
      key: 'blocked_requests',
      align: 'right',
      render: (value: number) => formatNumber(value),
    },
    {
      title: 'Conversations',
      dataIndex: 'conversations',
      key: 'conversations',
      align: 'right',
      render: (value: number) => formatNumber(value),
    },
    {
      title: 'IP addresses',
      key: 'ips',
      render: (_value, visitor) => {
        const [first, ...rest] = visitor.ip_addresses;
        if (!first) {
          return <span className="text-[var(--color-text-muted)]">—</span>;
        }
        return (
          <span className="whitespace-nowrap">
            <code className="text-xs">{first}</code>
            {rest.length > 0 ? (
              <Tooltip title={rest.join(', ')}>
                <button type="button" className="ml-1 text-xs text-[var(--color-primary)]">
                  +{rest.length} more
                </button>
              </Tooltip>
            ) : null}
          </span>
        );
      },
    },
    {
      title: 'First seen',
      dataIndex: 'first_seen',
      key: 'first_seen',
      render: (value: string) => (
        <span title={formatDateTime(value)}>{formatRelativeTime(value)}</span>
      ),
    },
    {
      title: 'Last seen',
      dataIndex: 'last_seen',
      key: 'last_seen',
      render: (value: string) => (
        <span title={formatDateTime(value)}>{formatRelativeTime(value)}</span>
      ),
    },
    {
      title: <span className="sr-only">Actions</span>,
      key: 'actions',
      align: 'right',
      // Pinned, so the action stays in view when the table scrolls sideways.
      fixed: 'right',
      render: (_value, visitor) => {
        const label = visitor.visitor_id ?? visitor.ip_addresses[0] ?? visitor.visitor_key;
        if (visitor.is_blocked) {
          const matching = blocksForVisitor(blocksQuery.data ?? [], visitor);
          return matching.length > 0 ? (
            <Button
              variant="outline"
              size="small"
              aria-label={`Unblock ${label}`}
              loading={unblockingKey === visitor.visitor_key}
              onClick={() => void unblock(visitor)}
            >
              Unblock
            </Button>
          ) : null;
        }
        return (
          <Button
            variant="ghost"
            size="small"
            danger
            aria-label={`Block ${label}`}
            icon={<Ban className="h-4 w-4" aria-hidden="true" />}
            disabled={!visitor.visitor_id && visitor.ip_addresses.length === 0}
            onClick={() => {
              setBlocking({ visitorId: visitor.visitor_id, ipAddresses: visitor.ip_addresses });
            }}
          >
            Block
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <DataTable<VisitorStats>
        rowKey="visitor_key"
        columns={columns}
        dataSource={visitorsQuery.data?.items ?? []}
        loading={visitorsQuery.isPending || visitorsQuery.isPlaceholderData}
        isError={visitorsQuery.isError}
        errorMessage={visitorsQuery.isError ? getSafeErrorMessage(visitorsQuery.error) : undefined}
        onRetry={() => void visitorsQuery.refetch()}
        pagination={visitorsQuery.data?.meta}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        emptyTitle="No visitors in this period"
        emptyDescription="Visitors appear here once they use the chatbot on your website."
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
