import { Alert } from 'antd';
import { Save } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { dataSourcePath, ROUTES } from '@/constants/route.constants';
import { DatasetPicker } from '@/features/data-sources/components/DatasetPicker';
import { PreviewDrawer } from '@/features/data-sources/components/PreviewDrawer';
import {
  useDataSourceQuery,
  useDataSourceSchemaQuery,
  useUpdateDataSourceMutation,
} from '@/features/data-sources/hooks/useDataSources';
import type { DataSource, SchemaResponse } from '@/features/data-sources/types/data-source.types';
import {
  draftFromSchema,
  emptySelections,
  type SelectionDraft,
  toSelections,
} from '@/features/data-sources/utils/selection.utils';
import { notify } from '@/services/notification.service';
import { getSafeErrorMessage } from '@/utils/error.utils';

function TablesEditor({
  source,
  schema,
  onReload,
}: {
  source: DataSource;
  schema: SchemaResponse;
  onReload: () => void;
}) {
  const navigate = useNavigate();
  const mutation = useUpdateDataSourceMutation(source.id);
  const [draft, setDraft] = useState<SelectionDraft>(() => draftFromSchema(schema.datasets));
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const chosen = Object.values(draft).filter((entry) => entry.selected).length;

  const save = () => {
    if (chosen === 0) {
      setProblem('Choose at least one table or collection.');
      return;
    }
    const empty = emptySelections(schema.datasets, draft);
    if (empty.length > 0) {
      setProblem(`Choose at least one column in ${empty.join(', ')}.`);
      return;
    }
    setProblem(null);
    mutation.mutate(
      { datasets: toSelections(schema.datasets, draft) },
      {
        onSuccess: (updated) => {
          notify.success('Tables saved', 'The data is being read and indexed now.');
          void navigate(dataSourcePath(updated.id));
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {schema.truncated ? (
        <Alert
          type="info"
          showIcon
          title="Only the first tables are listed"
          description="This database has more tables than can be shown. Use a database user that can only see the tables you want to share."
        />
      ) : null}

      {schema.datasets.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          title="No tables or collections found"
          description="Check that the database user can read the tables you want the chatbot to use."
        />
      ) : (
        <DatasetPicker
          datasets={schema.datasets}
          draft={draft}
          disabled={mutation.isPending}
          onChange={(name, next) => {
            setDraft((current) => ({ ...current, [name]: next }));
          }}
          onPreview={setPreviewing}
        />
      )}

      {problem ? (
        <p role="alert" className="text-sm font-medium text-[var(--color-error)]">
          {problem}
        </p>
      ) : null}
      {mutation.isError ? (
        <div className="space-y-2">
          <ApiErrorAlert error={mutation.error} className="mb-0" />
          <Button variant="outline" size="small" onClick={onReload}>
            Reload tables
          </Button>
        </div>
      ) : null}

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-bg-surface)] py-3">
        <span className="text-sm text-[var(--color-text-secondary)]" aria-live="polite">
          {chosen} of {schema.datasets.length} chosen
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => void navigate(dataSourcePath(source.id))}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            icon={<Save className="h-4 w-4" aria-hidden="true" />}
            loading={mutation.isPending}
            onClick={save}
            disabled={schema.datasets.length === 0}
          >
            Save and sync
          </Button>
        </div>
      </div>

      <PreviewDrawer
        sourceId={source.id}
        dataset={previewing}
        onClose={() => {
          setPreviewing(null);
        }}
      />
    </div>
  );
}

/** Step 3 of the wizard, and "Edit tables" later. */
export function DataSourceTablesPage() {
  const { sourceId = '' } = useParams();
  const sourceQuery = useDataSourceQuery(sourceId);
  const schemaQuery = useDataSourceSchemaQuery(sourceId);
  const source = sourceQuery.data;

  let body: React.ReactNode;
  if (sourceQuery.isError) {
    body = (
      <ErrorState
        title="This data source could not be loaded"
        description={getSafeErrorMessage(sourceQuery.error)}
        onRetry={() => void sourceQuery.refetch()}
      />
    );
  } else if (schemaQuery.isError) {
    body = (
      <ErrorState
        title="The tables could not be read"
        description={getSafeErrorMessage(schemaQuery.error)}
        onRetry={() => void schemaQuery.refetch()}
      />
    );
  } else if (!source || !schemaQuery.data) {
    body = (
      <div aria-busy="true">
        <p className="mb-3 text-sm text-[var(--color-text-secondary)]">Reading the tables…</p>
        <Skeleton paragraph={{ rows: 6 }} />
      </div>
    );
  } else {
    body = (
      <TablesEditor
        key={schemaQuery.dataUpdatedAt}
        source={source}
        schema={schemaQuery.data}
        onReload={() => void schemaQuery.refetch()}
      />
    );
  }

  return (
    <PageContainer maxWidth="lg">
      <PageHeader
        title="Choose tables"
        subtitle="Pick what the chatbot may read. Empty column choices mean every allowed column."
        breadcrumbs={[
          { label: 'Data sources', path: ROUTES.DATA_SOURCES },
          ...(source ? [{ label: source.name, path: dataSourcePath(source.id) }] : []),
          { label: 'Tables' },
        ]}
      />
      <Card>{body}</Card>
    </PageContainer>
  );
}
