import { TriangleAlert } from 'lucide-react';

import { StatusTag, Tooltip } from '@/components/ui/OverlayAndDisplay';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import {
  dataSourceStatusMeta,
  hasReadyWarning,
} from '@/features/data-sources/utils/data-source.utils';

export interface DataSourceStatusTagProps {
  source: Pick<DataSource, 'status' | 'current_stage' | 'error_message'>;
  /** Write the error and stage out in full (detail page) instead of a compact line. */
  detailed?: boolean;
}

/** Status badge plus what is happening: the sync stage, the failure, or a warning. */
export function DataSourceStatusTag({ source, detailed = false }: DataSourceStatusTagProps) {
  const meta = dataSourceStatusMeta(source.status);
  const warning = hasReadyWarning(source);
  const lineClass = detailed ? 'text-sm' : 'max-w-xs truncate text-xs';

  return (
    <span className="inline-flex min-w-0 flex-col items-start gap-1">
      <span className="inline-flex items-center gap-1">
        <StatusTag color={meta.color}>{meta.label}</StatusTag>
        {warning ? (
          <Tooltip title={source.error_message}>
            <span className="inline-flex text-[var(--color-warning)]">
              <TriangleAlert className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Warning: {source.error_message}</span>
            </span>
          </Tooltip>
        ) : null}
      </span>
      {source.status === 'syncing' && source.current_stage ? (
        <span className={`${lineClass} text-[var(--color-text-muted)]`}>
          {source.current_stage}
        </span>
      ) : null}
      {source.status === 'failed' && source.error_message ? (
        <span
          className={`${lineClass} text-[var(--color-error)]`}
          title={detailed ? undefined : source.error_message}
        >
          {source.error_message}
        </span>
      ) : null}
      {warning && detailed ? (
        <span className={`${lineClass} text-[var(--color-warning)]`}>{source.error_message}</span>
      ) : null}
    </span>
  );
}
