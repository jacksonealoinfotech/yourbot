import { Eye, Lock } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Tooltip } from '@/components/ui/OverlayAndDisplay';
import { Checkbox } from '@/components/ui/SelectionControls';
import { DATA_SOURCE_LIMITS } from '@/features/data-sources/schemas/data-source.schemas';
import type { SchemaDataset } from '@/features/data-sources/types/data-source.types';
import {
  allowedColumns,
  type DatasetDraft,
  type SelectionDraft,
} from '@/features/data-sources/utils/selection.utils';
import { formatNumber } from '@/utils/format.utils';

export const BLOCKED_COLUMN_HINT = 'Looks like a secret, never synced';

interface DatasetRowProps {
  dataset: SchemaDataset;
  draft: DatasetDraft;
  onChange: (next: DatasetDraft) => void;
  onPreview: () => void;
  disabled?: boolean;
}

function DatasetRow({ dataset, draft, onChange, onPreview, disabled }: DatasetRowProps) {
  const allowed = allowedColumns(dataset);
  const labelId = `dataset-label-${dataset.name}`;
  const toggleColumn = (name: string, checked: boolean) => {
    const columns = checked
      ? allowed.filter((column) => column === name || draft.columns.includes(column))
      : draft.columns.filter((column) => column !== name);
    onChange({ ...draft, columns });
  };

  return (
    <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Checkbox
          checked={draft.selected}
          disabled={disabled}
          onChange={(event) => {
            onChange({ ...draft, selected: event.target.checked });
          }}
        >
          <span className="font-medium break-all text-[var(--color-text-primary)]">
            {dataset.name}
          </span>
        </Checkbox>
        <span className="flex items-center gap-3">
          <span className="text-xs text-[var(--color-text-muted)]">
            {dataset.estimated_rows === null
              ? 'Row count unknown'
              : `About ${formatNumber(dataset.estimated_rows)} rows`}
          </span>
          <Button
            variant="ghost"
            size="small"
            icon={<Eye className="h-4 w-4" aria-hidden="true" />}
            onClick={onPreview}
            aria-label={`Preview ${dataset.name}`}
          >
            Preview
          </Button>
        </span>
      </div>

      {draft.selected ? (
        <div className="mt-4 space-y-4 border-t border-[var(--color-border)] pt-4">
          <div className="flex max-w-md flex-col gap-1.5">
            <label
              htmlFor={labelId}
              className="text-sm font-medium text-[var(--color-text-primary)]"
            >
              What is in it? (optional)
            </label>
            <Input
              id={labelId}
              value={draft.label}
              maxLength={DATA_SOURCE_LIMITS.LABEL}
              disabled={disabled}
              placeholder="e.g. Products and prices"
              onChange={(event) => {
                onChange({ ...draft, label: event.target.value });
              }}
            />
            <p className="text-xs text-[var(--color-text-muted)]">
              Helps the chatbot know when to use this table.
            </p>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">
              Columns ({draft.columns.length} of {allowed.length} chosen)
            </legend>
            <ul className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {dataset.columns.map((column) => (
                <li key={column.name} className="min-w-0">
                  {column.blocked ? (
                    <Tooltip title={BLOCKED_COLUMN_HINT}>
                      <span className="inline-flex">
                        <Checkbox checked={false} disabled>
                          <span className="inline-flex items-center gap-1 break-all">
                            {column.name}
                            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="sr-only">({BLOCKED_COLUMN_HINT})</span>
                          </span>
                        </Checkbox>
                      </span>
                    </Tooltip>
                  ) : (
                    <Checkbox
                      checked={draft.columns.includes(column.name)}
                      disabled={disabled}
                      onChange={(event) => {
                        toggleColumn(column.name, event.target.checked);
                      }}
                    >
                      <span className="break-all">{column.name}</span>
                      {column.type ? (
                        <span className="ml-1 text-xs text-[var(--color-text-muted)]">
                          {column.type}
                        </span>
                      ) : null}
                    </Checkbox>
                  )}
                </li>
              ))}
            </ul>
          </fieldset>
        </div>
      ) : null}
    </li>
  );
}

export interface DatasetPickerProps {
  datasets: SchemaDataset[];
  draft: SelectionDraft;
  onChange: (name: string, next: DatasetDraft) => void;
  onPreview: (name: string) => void;
  disabled?: boolean;
}

/** Step 3: tick tables, label them, and choose their columns. Secret-looking columns are locked. */
export function DatasetPicker({
  datasets,
  draft,
  onChange,
  onPreview,
  disabled,
}: DatasetPickerProps) {
  return (
    <ul className="space-y-3" aria-label="Tables and collections">
      {datasets.map((dataset) => {
        const entry = draft[dataset.name];
        if (!entry) {
          return null;
        }
        return (
          <DatasetRow
            key={dataset.name}
            dataset={dataset}
            draft={entry}
            disabled={disabled}
            onChange={(next) => {
              onChange(dataset.name, next);
            }}
            onPreview={() => {
              onPreview(dataset.name);
            }}
          />
        );
      })}
    </ul>
  );
}
