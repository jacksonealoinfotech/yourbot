import { Table as AntTable, type TableProps as AntTableProps } from 'antd';
import type { Key, ReactNode } from 'react';

import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import type { PaginationMeta } from '@/types';

export interface DataTableProps<TRecord extends object> extends Omit<
  AntTableProps<TRecord>,
  'pagination' | 'title'
> {
  dataSource: TRecord[];
  pagination?: PaginationMeta;
  onPageChange?: (page: number, pageSize: number) => void;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
}

const DEFAULT_TABLE_SCROLL: AntTableProps<object>['scroll'] = { x: 'max-content' };

type Columns<TRecord> = NonNullable<AntTableProps<TRecord>['columns']>;

function recordKey<TRecord extends object>(
  record: TRecord,
  index: number,
  rowKey: AntTableProps<TRecord>['rowKey'],
): Key {
  if (typeof rowKey === 'function') {
    return rowKey(record, index);
  }
  return (record as Record<PropertyKey, Key | undefined>)[rowKey ?? 'key'] ?? index;
}

function cellContent<TRecord extends object>(
  column: Columns<TRecord>[number],
  record: TRecord,
  index: number,
): ReactNode {
  if ('children' in column) {
    return null;
  }
  const { dataIndex, render } = column;
  const value: unknown =
    typeof dataIndex === 'string' ? (record as Record<string, unknown>)[dataIndex] : undefined;
  return (render ? render(value, record, index) : value) as ReactNode;
}

/**
 * One table row on a phone, built from the same columns: the first is the heading, named ones
 * become label and value, and the actions column (its title is not plain text) closes the card.
 */
function RecordCard<TRecord extends object>({
  record,
  index,
  columns,
  expandable,
}: {
  record: TRecord;
  index: number;
  columns: Columns<TRecord>;
  expandable: AntTableProps<TRecord>['expandable'];
}) {
  const [heading, ...rest] = columns;
  const named = rest.filter((column) => typeof column.title === 'string');
  const actions = rest.filter((column) => typeof column.title !== 'string');
  const details =
    expandable?.expandedRowRender && (expandable.rowExpandable?.(record) ?? true)
      ? expandable.expandedRowRender(record, index, 0, true)
      : null;
  return (
    <>
      {heading ? (
        <div className="min-w-0 font-medium">{cellContent(heading, record, index)}</div>
      ) : null}
      <dl className="mt-3 space-y-2">
        {named.map((column) => (
          <div
            key={String(column.key ?? (column.title as string))}
            className="flex items-start justify-between gap-4 text-sm"
          >
            <dt className="shrink-0 text-[var(--color-text-muted)]">{column.title as string}</dt>
            <dd className="min-w-0 text-right break-words text-[var(--color-text-primary)]">
              {cellContent(column, record, index)}
            </dd>
          </div>
        ))}
      </dl>
      {actions.map((column, position) => (
        <div key={String(column.key ?? position)} className="mt-3 flex justify-end empty:hidden">
          {cellContent(column, record, index)}
        </div>
      ))}
      {details ? <div className="mt-3">{details as ReactNode}</div> : null}
    </>
  );
}

export function DataTable<TRecord extends object>({
  dataSource,
  pagination,
  onPageChange,
  isError = false,
  errorMessage,
  onRetry,
  emptyTitle,
  emptyDescription,
  emptyAction,
  toolbar,
  className,
  loading,
  scroll = DEFAULT_TABLE_SCROLL,
  ...props
}: DataTableProps<TRecord>) {
  const isPhone = useMediaQuery('(max-width: 639px)');

  if (isError) {
    return (
      <ErrorState
        title="Failed to load table data"
        description={errorMessage}
        onRetry={onRetry}
        className={className}
      />
    );
  }

  const showEmpty = !loading && dataSource.length === 0;

  return (
    <div className={cn('surface overflow-hidden', className)}>
      {toolbar ? (
        <div className="border-b border-[var(--color-border)] px-4 py-3">{toolbar}</div>
      ) : null}

      {showEmpty ? (
        <div className="p-4">
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
            className="border-none py-10"
          />
        </div>
      ) : isPhone && dataSource.length > 0 ? (
        <ul
          aria-busy={Boolean(loading)}
          className={cn('stagger divide-y divide-[var(--color-border)]', loading && 'opacity-60')}
        >
          {dataSource.map((record, index) => (
            <li key={recordKey(record, index, props.rowKey)} className="p-4">
              <RecordCard
                record={record}
                index={index}
                columns={props.columns ?? []}
                expandable={props.expandable}
              />
            </li>
          ))}
        </ul>
      ) : (
        <AntTable<TRecord>
          dataSource={dataSource}
          loading={loading}
          pagination={false}
          scroll={scroll}
          {...props}
        />
      )}

      {pagination && pagination.total_items > 0 && onPageChange ? (
        <div className="border-t border-[var(--color-border)] px-4">
          <Pagination
            current={pagination.page}
            pageSize={pagination.page_size}
            total={pagination.total_items}
            onChange={onPageChange}
          />
        </div>
      ) : null}
    </div>
  );
}
