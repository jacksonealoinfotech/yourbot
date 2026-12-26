import type { TableColumnsType } from 'antd';
import { Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { ExternalLink } from '@/components/common/ExternalLink';
import { DataTable } from '@/components/data-display/DataTable';
import { Button } from '@/components/ui/Button';
import { Tooltip } from '@/components/ui/OverlayAndDisplay';
import { websitePath } from '@/constants/route.constants';
import { WebsiteStatusTag } from '@/features/websites/components/StatusTags';
import type { Website } from '@/features/websites/types/website.types';
import type { PaginatedResponse } from '@/types';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

export interface WebsitesTableProps {
  data: PaginatedResponse<Website> | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onPageChange: (page: number, pageSize: number) => void;
  onAddClick: () => void;
}

const numberFormatter = new Intl.NumberFormat();

const columns: TableColumnsType<Website> = [
  {
    title: 'Website',
    key: 'website',
    render: (_value, website) => (
      <div className="min-w-0">
        <Link
          to={websitePath(website.id)}
          className="font-medium text-[var(--color-text-primary)] hover:text-[var(--color-primary)]"
        >
          {website.name}
        </Link>
        <ExternalLink
          href={website.root_url}
          className="block truncate text-xs text-[var(--color-text-muted)] hover:underline"
        >
          {website.domain}
        </ExternalLink>
      </div>
    ),
  },
  {
    title: 'Status',
    key: 'status',
    render: (_value, website) => <WebsiteStatusTag website={website} />,
  },
  {
    title: 'Pages',
    dataIndex: 'page_count',
    key: 'page_count',
    align: 'right',
    render: (value: number) => numberFormatter.format(value),
  },
  {
    title: 'Chunks',
    dataIndex: 'chunk_count',
    key: 'chunk_count',
    align: 'right',
    responsive: ['md'],
    render: (value: number) => numberFormatter.format(value),
  },
  {
    title: 'Contacts',
    dataIndex: 'contact_count',
    key: 'contact_count',
    align: 'right',
    responsive: ['md'],
    render: (value: number) => numberFormatter.format(value),
  },
  {
    title: 'Last indexed',
    dataIndex: 'last_indexed_at',
    key: 'last_indexed_at',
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
];

export function WebsitesTable({
  data,
  isLoading,
  error,
  onRetry,
  onPageChange,
  onAddClick,
}: WebsitesTableProps) {
  const navigate = useNavigate();

  return (
    <DataTable<Website>
      rowKey="id"
      columns={columns}
      rowClassName="cursor-pointer"
      onRow={(website) => ({
        // The whole row opens the website; the name stays a real link for keyboard and
        // middle-click users. Clicks on links inside the row (the name, the external
        // domain) keep their own behaviour.
        onClick: (event) => {
          if ((event.target as HTMLElement).closest('a')) return;
          void navigate(websitePath(website.id));
        },
      })}
      dataSource={data?.items ?? []}
      pagination={data?.meta}
      onPageChange={onPageChange}
      loading={isLoading}
      isError={Boolean(error)}
      errorMessage={error ? getSafeErrorMessage(error) : undefined}
      onRetry={onRetry}
      emptyTitle="No websites yet"
      emptyDescription="Add your website and we will build a chatbot that answers from its content."
      emptyAction={
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={onAddClick}
        >
          Add website
        </Button>
      }
    />
  );
}
