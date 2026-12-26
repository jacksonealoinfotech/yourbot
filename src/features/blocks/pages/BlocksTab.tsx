import type { TableColumnsType } from 'antd';
import { Ban } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/data-display/DataTable';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Button } from '@/components/ui/Button';
import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { BlockDialog } from '@/features/blocks/components/BlockDialog';
import { useBlocksQuery, useDeleteBlockMutation } from '@/features/blocks/hooks/useBlocks';
import type { Block } from '@/features/blocks/types/block.types';
import { BLOCK_TYPE_LABEL, sortBlocks } from '@/features/blocks/utils/block.utils';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { paginateLocally } from '@/utils/pagination.utils';

export function BlocksTab() {
  const { website } = useWebsiteDetailContext();
  const blocksQuery = useBlocksQuery(website.id);
  const deleteMutation = useDeleteBlockMutation(website.id);
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const blocks = paginateLocally(sortBlocks(blocksQuery.data ?? []), page, pageSize);

  const columns: TableColumnsType<Block> = [
    {
      title: 'Type',
      dataIndex: 'block_type',
      key: 'block_type',
      render: (type: Block['block_type']) => (
        <StatusTag color={type === 'ip' ? 'orange' : 'purple'} className="m-0">
          {BLOCK_TYPE_LABEL[type]}
        </StatusTag>
      ),
    },
    {
      title: 'Blocked value',
      dataIndex: 'value',
      key: 'value',
      render: (value: string) => <code className="break-all text-xs">{value}</code>,
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string | null) =>
        reason ? (
          <span className="line-clamp-2 max-w-sm">{reason}</span>
        ) : (
          <span className="text-[var(--color-text-muted)]">—</span>
        ),
    },
    {
      title: 'Blocked',
      dataIndex: 'created_at',
      key: 'created_at',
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
      render: (_value, block) => (
        <Button
          variant="outline"
          size="small"
          aria-label={`Unblock ${block.value}`}
          onClick={() => {
            deleteMutation.mutate(block);
          }}
        >
          Unblock
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Blocked visitors"
        description="The chatbot refuses every request from these visitors and IP addresses. Their refused requests are counted as blocked in Analytics and Failures."
        actions={
          <Button
            variant="primary"
            icon={<Ban className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setDialogOpen(true);
            }}
          >
            Block visitor or IP
          </Button>
        }
      />

      <DataTable<Block>
        rowKey="id"
        columns={columns}
        dataSource={blocks.items}
        loading={blocksQuery.isPending}
        isError={blocksQuery.isError}
        errorMessage={blocksQuery.isError ? getSafeErrorMessage(blocksQuery.error) : undefined}
        onRetry={() => void blocksQuery.refetch()}
        pagination={blocks.meta}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        emptyTitle="Nobody is blocked"
        emptyDescription="Block abusive visitors from Analytics, Failures or with the button above."
      />

      <BlockDialog
        websiteId={website.id}
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
        }}
      />
    </div>
  );
}
