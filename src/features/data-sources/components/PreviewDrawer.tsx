import { ErrorState } from '@/components/feedback/ErrorState';
import { Drawer, Skeleton } from '@/components/ui/OverlayAndDisplay';
import { useDataSourcePreviewQuery } from '@/features/data-sources/hooks/useDataSources';
import { cellText } from '@/features/data-sources/utils/data-source.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

export interface PreviewDrawerProps {
  sourceId: string;
  /** The table to preview; null closes the drawer. */
  dataset: string | null;
  onClose: () => void;
}

/** Preview rows have no ID; their position in this response is a stable key. */
function keyedRows(rows: Record<string, unknown>[]) {
  return rows.map((row, position) => ({ key: `row-${String(position)}`, row }));
}

/** A few rows as the chatbot will read them. Every value is shown as plain text. */
export function PreviewDrawer({ sourceId, dataset, onClose }: PreviewDrawerProps) {
  const query = useDataSourcePreviewQuery(sourceId, dataset);
  const data = query.data;

  return (
    <Drawer
      open={dataset !== null}
      onClose={onClose}
      title={dataset ? `Preview: ${dataset}` : 'Preview'}
      size="large"
    >
      {query.isPending ? (
        <Skeleton paragraph={{ rows: 6 }} />
      ) : query.isError ? (
        <ErrorState
          title="The preview could not be loaded"
          description={getSafeErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : data && data.rows.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
          <table className="min-w-full text-left text-xs">
            <caption className="sr-only">First rows of {data.dataset}</caption>
            <thead className="bg-[var(--color-bg-muted)]">
              <tr>
                {data.columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="px-3 py-2 font-semibold whitespace-nowrap"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keyedRows(data.rows).map(({ key, row }) => (
                <tr key={key} className="border-t border-[var(--color-border)] align-top">
                  {data.columns.map((column) => (
                    <td key={column} className="max-w-xs px-3 py-2 break-words whitespace-pre-wrap">
                      {cellText(row[column])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-secondary)]">This table has no rows.</p>
      )}
      <p className="mt-3 text-xs text-[var(--color-text-muted)]">
        Columns that look like secrets are left out and never read.
      </p>
    </Drawer>
  );
}
