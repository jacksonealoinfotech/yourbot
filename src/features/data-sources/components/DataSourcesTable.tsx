import type { TableColumnsType } from 'antd';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { DataTable } from '@/components/data-display/DataTable';
import { Button } from '@/components/ui/Button';
import { Tooltip } from '@/components/ui/OverlayAndDisplay';
import { dataSourcePath, dataSourceTablesPath } from '@/constants/route.constants';
import { DataSourceStatusTag } from '@/features/data-sources/components/DataSourceStatusTag';
import { KindIcon } from '@/features/data-sources/components/KindIcon';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import {
  kindLabel,
  sharingLabel,
  sourceOrigin,
} from '@/features/data-sources/utils/data-source.utils';
import type { PaginatedResponse } from '@/types';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { formatNumber } from '@/utils/format.utils';

export interface DataSourcesTableProps {
  data: PaginatedResponse<DataSource> | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onPageChange: (page: number, pageSize: number) => void;
  onAddClick: () => void;
  /** Name of a linked website, for the "Used by" column. */
  websiteName?: (websiteId: string) => string;
  emptyDescription?: string;
}

export function DataSourcesTable({
  data,
  isLoading,
  error,
  onRetry,
  onPageChange,
  onAddClick,
  websiteName,
  emptyDescription = 'Connect a database or upload a backup so your chatbot can answer from your products, prices and stock.',
}: DataSourcesTableProps) {
  const columns = useMemo<TableColumnsType<DataSource>>(
    () => [
      {
        title: 'Data source',
        key: 'name',
        render: (_value, source) => {
          const origin = sourceOrigin(source);
          return (
            <div className="flex min-w-0 items-start gap-2">
              <KindIcon kind={source.kind} className="mt-1 text-[var(--color-text-muted)]" />
              <div className="min-w-0">
                <Link
                  to={dataSourcePath(source.id)}
                  className="font-medium text-[var(--color-text-primary)] hover:text-[var(--color-primary)]"
                >
                  {source.name}
                </Link>
                <span className="block max-w-xs truncate text-xs text-[var(--color-text-muted)]">
                  {kindLabel(source.kind)}
                  {origin ? ` · ${origin}` : ''}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        title: 'Status',
        key: 'status',
        render: (_value, source) => (
          <div className="flex flex-col items-start gap-1">
            <DataSourceStatusTag source={source} />
            {source.status === 'needs_setup' ? (
              <Link
                to={dataSourceTablesPath(source.id)}
                className="text-xs text-[var(--color-primary)] hover:underline"
              >
                Choose tables<span className="sr-only"> for {source.name}</span>
              </Link>
            ) : null}
          </div>
        ),
      },
      {
        title: 'Used by',
        key: 'sharing',
        render: (_value, source) => {
          const names = websiteName ? source.website_ids.map(websiteName) : [];
          return (
            <div className="min-w-0">
              <span className="text-sm text-[var(--color-text-primary)]">
                {sharingLabel(source.sharing)}
              </span>
              {names.length > 0 ? (
                <span className="block max-w-xs truncate text-xs text-[var(--color-text-muted)]">
                  {names.join(', ')}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        title: 'Rows',
        dataIndex: 'rows_synced',
        key: 'rows_synced',
        align: 'right',
        responsive: ['md'],
        render: (value: number) => formatNumber(value),
      },
      {
        title: 'Last synced',
        dataIndex: 'last_synced_at',
        key: 'last_synced_at',
        responsive: ['sm'],
        render: (value: string | null) =>
          value ? (
            <Tooltip title={formatDateTime(value)}>
              <time dateTime={value} className="text-xs text-[var(--color-text-secondary)]">
                {formatRelativeTime(value)}
              </time>
            </Tooltip>
          ) : (
            <span className="text-xs text-[var(--color-text-muted)]">Not yet</span>
          ),
      },
    ],
    [websiteName],
  );

  return (
    <DataTable<DataSource>
      rowKey="id"
      columns={columns}
      dataSource={data?.items ?? []}
      pagination={data?.meta}
      onPageChange={onPageChange}
      loading={isLoading}
      isError={Boolean(error)}
      errorMessage={error ? getSafeErrorMessage(error) : undefined}
      onRetry={onRetry}
      emptyTitle="No data sources yet"
      emptyDescription={emptyDescription}
      emptyAction={
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={onAddClick}
        >
          Add data source
        </Button>
      }
    />
  );
}
