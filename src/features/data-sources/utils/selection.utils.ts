import type {
  DatasetSelectionIn,
  SchemaDataset,
} from '@/features/data-sources/types/data-source.types';

/** What the owner picked for one table, while editing. */
export interface DatasetDraft {
  selected: boolean;
  label: string;
  /** Allowed columns that are ticked, in schema order. */
  columns: string[];
}

export type SelectionDraft = Record<string, DatasetDraft>;

export function allowedColumns(dataset: SchemaDataset): string[] {
  return dataset.columns.filter((column) => !column.blocked).map((column) => column.name);
}

/**
 * The editing state from the schema. A table with no column ticked yet starts with every
 * allowed column, which is what an empty `columns` list means to the backend.
 */
export function draftFromSchema(datasets: SchemaDataset[]): SelectionDraft {
  const draft: SelectionDraft = {};
  for (const dataset of datasets) {
    const allowed = allowedColumns(dataset);
    const ticked = dataset.columns
      .filter((column) => column.selected && !column.blocked)
      .map((column) => column.name);
    draft[dataset.name] = {
      selected: dataset.selected,
      label: dataset.label ?? '',
      columns: ticked.length > 0 ? ticked : allowed,
    };
  }
  return draft;
}

/** Tables that are ticked but have no column left, so they would sync nothing. */
export function emptySelections(datasets: SchemaDataset[], draft: SelectionDraft): string[] {
  return datasets
    .filter((dataset) => {
      const entry = draft[dataset.name];
      return entry?.selected === true && entry.columns.length === 0;
    })
    .map((dataset) => dataset.name);
}

/** The PATCH body. Every allowed column ticked is sent as `[]` ("all allowed columns"). */
export function toSelections(
  datasets: SchemaDataset[],
  draft: SelectionDraft,
): DatasetSelectionIn[] {
  const selections: DatasetSelectionIn[] = [];
  for (const dataset of datasets) {
    const entry = draft[dataset.name];
    if (!entry?.selected) {
      continue;
    }
    const allowed = allowedColumns(dataset);
    const columns = allowed.filter((name) => entry.columns.includes(name));
    selections.push({
      name: dataset.name,
      label: entry.label.trim() || null,
      columns: columns.length === allowed.length ? [] : columns,
    });
  }
  return selections;
}
