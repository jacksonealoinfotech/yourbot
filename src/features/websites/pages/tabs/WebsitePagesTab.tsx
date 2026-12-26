import type { TableColumnsType } from 'antd';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { DataTable } from '@/components/data-display/DataTable';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { PageDetailDrawer } from '@/features/websites/components/PageDetailDrawer';
import { PageStatusTag } from '@/features/websites/components/StatusTags';
import { useWebsitePagesQuery } from '@/features/websites/hooks/useWebsites';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { WebsitePageSummary } from '@/features/websites/types/website.types';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

/** The open page's id lives in the URL so the drawer survives a reload and can be linked. */
const PAGE_ID_PARAM = 'pageId';

const numberFormatter = new Intl.NumberFormat();

export function WebsitePagesTab() {
  const { website } = useWebsiteDetailContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const pagesQuery = useWebsitePagesQuery(website.id, { page, page_size: pageSize });
  const openPageId = searchParams.get(PAGE_ID_PARAM);

  const setOpenPage = (pageId: string | null) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (pageId) {
          next.set(PAGE_ID_PARAM, pageId);
        } else {
          next.delete(PAGE_ID_PARAM);
        }
        return next;
      },
      { replace: pageId === null },
    );
  };

  const columns: TableColumnsType<WebsitePageSummary> = [
    {
      title: 'Page',
      key: 'page',
      render: (_value, row) => (
        <button
          type="button"
          onClick={() => {
            setOpenPage(row.id);
          }}
          className="block max-w-full cursor-pointer text-left sm:max-w-72 2xl:max-w-md"
        >
          <span className="block truncate font-medium text-[var(--color-text-primary)] hover:text-[var(--color-primary)]">
            {row.title ?? row.url}
          </span>
          {row.title ? (
            <span className="block truncate text-xs text-[var(--color-text-muted)]">{row.url}</span>
          ) : null}
        </button>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value: WebsitePageSummary['status'], row) => (
        <span title={row.error_message ?? undefined}>
          <PageStatusTag status={value} />
        </span>
      ),
    },
    {
      title: 'HTTP',
      dataIndex: 'http_status',
      key: 'http_status',
      align: 'right',
      render: (value: number | null) => value ?? '—',
    },
    {
      title: 'Depth',
      dataIndex: 'depth',
      key: 'depth',
      align: 'right',
    },
    {
      title: 'Chunks',
      dataIndex: 'chunk_count',
      key: 'chunk_count',
      align: 'right',
      render: (value: number) => numberFormatter.format(value),
    },
    {
      title: 'Last indexed',
      dataIndex: 'last_indexed_at',
      key: 'last_indexed_at',
      render: (value: string | null) =>
        value ? <span title={formatDateTime(value)}>{formatRelativeTime(value)}</span> : 'Never',
    },
  ];

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Pages"
        description="Every page the crawler found on your website. Open one to see the text your chatbot learned."
      />
      <DataTable<WebsitePageSummary>
        rowKey="id"
        columns={columns}
        dataSource={pagesQuery.data?.items ?? []}
        loading={pagesQuery.isPending || pagesQuery.isPlaceholderData}
        isError={pagesQuery.isError}
        errorMessage={pagesQuery.isError ? getSafeErrorMessage(pagesQuery.error) : undefined}
        onRetry={() => void pagesQuery.refetch()}
        pagination={pagesQuery.data?.meta}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        emptyTitle="No pages yet"
        emptyDescription="Pages appear here as the crawler finds them."
      />
      <PageDetailDrawer
        websiteId={website.id}
        pageId={openPageId}
        onClose={() => {
          setOpenPage(null);
        }}
      />
    </div>
  );
}
