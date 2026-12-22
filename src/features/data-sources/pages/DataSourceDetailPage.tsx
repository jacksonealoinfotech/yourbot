import { Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { HTTP_STATUS } from '@/constants/api.constants';
import { dataSourceTablesPath, ROUTES } from '@/constants/route.constants';
import {
  LinkedWebsitesField,
  RenameField,
  ReplaceCredentialsButton,
  SyncIntervalField,
} from '@/features/data-sources/components/DataSourceSettings';
import { DataSourceStatusTag } from '@/features/data-sources/components/DataSourceStatusTag';
import { KindIcon } from '@/features/data-sources/components/KindIcon';
import {
  useDataSourceQuery,
  useDeleteDataSourceMutation,
  useSyncDataSourceMutation,
} from '@/features/data-sources/hooks/useDataSources';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import {
  formatBytes,
  isConnectionKind,
  isSyncActive,
  kindLabel,
  sharingLabel,
  syncIntervalLabel,
} from '@/features/data-sources/utils/data-source.utils';
import { useRealtimeEvent } from '@/hooks/useRealtimeEvent';
import { notify } from '@/services/notification.service';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage, isApiError } from '@/utils/error.utils';
import { formatNumber } from '@/utils/format.utils';

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
      <dd className="text-sm break-words text-[var(--color-text-primary)]">{children}</dd>
    </div>
  );
}

function When({ value, empty }: { value: string | null; empty: string }) {
  if (!value) {
    return <span className="text-[var(--color-text-muted)]">{empty}</span>;
  }
  return (
    <time dateTime={value} title={formatDateTime(value)}>
      {formatRelativeTime(value)}
    </time>
  );
}

function Summary({ source }: { source: DataSource }) {
  const isDatabase = isConnectionKind(source.kind);
  return (
    <Card>
      <div className="mb-4">
        <DataSourceStatusTag source={source} detailed />
      </div>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Type">
          <span className="inline-flex items-center gap-1.5">
            <KindIcon kind={source.kind} />
            {kindLabel(source.kind)}
          </span>
        </Fact>
        <Fact label={isDatabase ? 'Connection' : 'File'}>
          {source.connection?.display ??
            (source.upload
              ? `${source.upload.filename} (${formatBytes(source.upload.size_bytes)})`
              : '—')}
        </Fact>
        <Fact label="Used by">{sharingLabel(source.sharing)}</Fact>
        <Fact label="Rows synced">{formatNumber(source.rows_synced)}</Fact>
        <Fact label="Chunks indexed">{formatNumber(source.chunks_indexed)}</Fact>
        <Fact label="Last synced">
          <When value={source.last_synced_at} empty="Not yet" />
        </Fact>
        {isDatabase ? (
          <Fact label="Next sync">
            {source.sync_interval_hours === 0 ? (
              'Manual only'
            ) : (
              <>
                <When value={source.next_sync_at} empty="Not scheduled" />{' '}
                <span className="text-[var(--color-text-muted)]">
                  ({syncIntervalLabel(source.sync_interval_hours).toLowerCase()})
                </span>
              </>
            )}
          </Fact>
        ) : null}
        <Fact label="Added">{formatDateTime(source.created_at)}</Fact>
        <Fact label="Updated">
          <When value={source.updated_at} empty="—" />
        </Fact>
      </dl>
    </Card>
  );
}

function TablesCard({ source }: { source: DataSource }) {
  const navigate = useNavigate();
  return (
    <Card
      title="Tables"
      extra={
        <Button
          variant="outline"
          size="small"
          icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
          onClick={() => void navigate(dataSourceTablesPath(source.id))}
        >
          {source.datasets.length === 0 ? 'Choose tables' : 'Edit tables'}
        </Button>
      }
    >
      {source.datasets.length === 0 ? (
        <p className="text-sm text-[var(--color-text-secondary)]">
          No table chosen yet. The chatbot uses this source once you choose at least one.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)]">
          {source.datasets.map((dataset) => (
            <li key={dataset.name} className="py-2 text-sm">
              <span className="font-medium break-all text-[var(--color-text-primary)]">
                {dataset.name}
              </span>
              {dataset.label ? (
                <span className="text-[var(--color-text-secondary)]"> · {dataset.label}</span>
              ) : null}
              <span className="block text-xs text-[var(--color-text-muted)]">
                {dataset.columns.length === 0
                  ? 'Every allowed column'
                  : `${String(dataset.columns.length)} columns: ${dataset.columns.join(', ')}`}
                {dataset.max_rows ? ` · at most ${formatNumber(dataset.max_rows)} rows` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DetailBody({ source }: { source: DataSource }) {
  const navigate = useNavigate();
  const syncMutation = useSyncDataSourceMutation(source.id);
  const deleteMutation = useDeleteDataSourceMutation(source.id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isDatabase = isConnectionKind(source.kind);
  const canSync = source.datasets.length > 0 && !isSyncActive(source);

  // Deleted in another tab or session: leave, unless this screen is deleting it.
  useRealtimeEvent('data_source.deleted', ({ data }) => {
    if (
      data.data_source_id === source.id &&
      !deleteMutation.isPending &&
      !deleteMutation.isSuccess
    ) {
      notify.info(`${source.name} was deleted`);
      void navigate(ROUTES.DATA_SOURCES, { replace: true });
    }
  });

  const confirmDelete = () => {
    deleteMutation.mutate(undefined, {
      onSuccess: () => {
        void navigate(ROUTES.DATA_SOURCES, { replace: true });
      },
    });
  };

  return (
    <>
      <PageHeader
        title={source.name}
        subtitle={source.connection?.display ?? source.upload?.filename ?? kindLabel(source.kind)}
        breadcrumbs={[{ label: 'Data sources', path: ROUTES.DATA_SOURCES }, { label: source.name }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              loading={syncMutation.isPending}
              disabled={!canSync}
              title={
                source.datasets.length === 0
                  ? 'Choose tables first'
                  : isSyncActive(source)
                    ? 'A sync is already running'
                    : undefined
              }
              onClick={() => {
                syncMutation.mutate();
              }}
            >
              Sync now
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                deleteMutation.reset();
                setConfirmingDelete(true);
              }}
            >
              Delete
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-5">
        <Summary source={source} />

        <TablesCard source={source} />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card title="Settings">
            <div className="space-y-5">
              <RenameField key={source.name} source={source} />
              {isDatabase ? <SyncIntervalField source={source} /> : null}
              {isConnectionKind(source.kind) ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">
                    Connection details
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Passwords are never shown. Enter new details if the password changed or the
                    database moved.
                  </p>
                  <ReplaceCredentialsButton source={source} kind={source.kind} />
                </div>
              ) : null}
            </div>
          </Card>

          <Card title="Linked websites">
            <LinkedWebsitesField key={source.website_ids.join(',')} source={source} />
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        danger
        title={`Delete ${source.name}?`}
        description={
          <div className="space-y-2">
            <p>This removes the data from every linked chatbot.</p>
            {deleteMutation.isError ? (
              <p role="alert" className="font-medium text-[var(--color-error)]">
                {getSafeErrorMessage(deleteMutation.error)} The data source was kept.
              </p>
            ) : null}
          </div>
        }
        confirmText="Delete"
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          setConfirmingDelete(false);
        }}
      />
    </>
  );
}

export function DataSourceDetailPage() {
  const { sourceId = '' } = useParams();
  const query = useDataSourceQuery(sourceId);

  let body: React.ReactNode;
  if (query.data) {
    body = <DetailBody source={query.data} />;
  } else if (query.isError) {
    const notFound = isApiError(query.error) && query.error.status === HTTP_STATUS.NOT_FOUND;
    body = (
      <ErrorState
        title={notFound ? 'Data source not found' : 'This data source could not be loaded'}
        description={notFound ? 'It may have been deleted.' : getSafeErrorMessage(query.error)}
        onRetry={notFound ? undefined : () => void query.refetch()}
      />
    );
  } else {
    body = <Skeleton paragraph={{ rows: 8 }} />;
  }

  return <PageContainer>{body}</PageContainer>;
}
