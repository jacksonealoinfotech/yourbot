import type {
  ConnectionKind,
  DataSource,
  DataSourceKind,
  DataSourceSharing,
  DataSourceStatus,
  FormatsResponse,
} from '@/features/data-sources/types/data-source.types';

export interface StatusMeta {
  label: string;
  color: string;
}

export const DATA_SOURCE_STATUS_META: Record<DataSourceStatus, StatusMeta> = {
  needs_setup: { label: 'Choose tables', color: 'gold' },
  pending: { label: 'Queued', color: 'default' },
  syncing: { label: 'Syncing', color: 'processing' },
  ready: { label: 'Ready', color: 'success' },
  failed: { label: 'Failed', color: 'error' },
};

/** Status meta that tolerates a status this build does not know yet. */
export function dataSourceStatusMeta(status: string): StatusMeta {
  return status in DATA_SOURCE_STATUS_META
    ? DATA_SOURCE_STATUS_META[status as DataSourceStatus]
    : { label: status, color: 'default' };
}

const SHARING_LABELS: Record<string, string> = {
  dedicated: "This website's own database",
  shared: 'Shared between websites',
  unlinked: 'Not used by any chatbot',
};

export function sharingLabel(sharing: DataSourceSharing): string {
  return SHARING_LABELS[sharing] ?? sharing;
}

export const KIND_LABELS: Record<DataSourceKind, string> = {
  postgres: 'PostgreSQL',
  mysql: 'MySQL / MariaDB',
  mongodb: 'MongoDB',
  sqlite_file: 'SQLite file',
  csv_file: 'CSV / TSV file',
  json_file: 'JSON file',
};

export function kindLabel(kind: string): string {
  return kind in KIND_LABELS ? KIND_LABELS[kind as DataSourceKind] : kind;
}

const CONNECTION_KINDS: readonly string[] = ['postgres', 'mysql', 'mongodb'];

export function isConnectionKind(kind: string): kind is ConnectionKind {
  return CONNECTION_KINDS.includes(kind);
}

/** Default port per SQL engine, prefilled in the connection form. */
export const DEFAULT_PORTS: Record<Exclude<ConnectionKind, 'mongodb'>, number> = {
  postgres: 5432,
  mysql: 3306,
};

/** A sync is queued or running, so "Sync now" is pointless. */
export function isSyncActive(source: Pick<DataSource, 'status'>): boolean {
  return source.status === 'pending' || source.status === 'syncing';
}

/** Ready, but the last sync reported a problem (for example a table that disappeared). */
export function hasReadyWarning(source: Pick<DataSource, 'status' | 'error_message'>): boolean {
  return source.status === 'ready' && Boolean(source.error_message);
}

/** The single line that describes where the data comes from. Never contains a secret. */
export function sourceOrigin(source: Pick<DataSource, 'connection' | 'upload'>): string | null {
  return source.connection?.display ?? source.upload?.filename ?? null;
}

export const SYNC_INTERVAL_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'Manual only' },
  { value: 1, label: 'Every hour' },
  { value: 6, label: 'Every 6 hours' },
  { value: 12, label: 'Every 12 hours' },
  { value: 24, label: 'Every day' },
  { value: 168, label: 'Every week' },
];

export function syncIntervalLabel(hours: number): string {
  return (
    SYNC_INTERVAL_OPTIONS.find((option) => option.value === hours)?.label ??
    `Every ${String(hours)} hours`
  );
}

/** `52428800` -> `50 MB`. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`;
  }
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 10 || Number.isInteger(value) ? Math.round(value) : value.toFixed(1);
  return `${String(rounded)} ${units[unit] ?? 'GB'}`;
}

/** `report.CSV` -> `.csv`; empty when there is no extension. */
export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(dot).toLowerCase() : '';
}

/** The `accept` list for the upload input. */
export const UPLOAD_ACCEPT = '.sqlite,.sqlite3,.db,.csv,.tsv,.json,.jsonl,.ndjson';

/**
 * Checks a file before it is sent: a refused format gets the server's own explanation, an
 * oversized file says the limit. Returns null when the file can be uploaded.
 */
export function uploadProblem(
  file: Pick<File, 'name' | 'size'>,
  formats: Pick<FormatsResponse, 'refused' | 'uploads' | 'max_upload_bytes'>,
): string | null {
  const extension = fileExtension(file.name);
  const refused = formats.refused[extension];
  if (refused) {
    return refused;
  }
  const accepted = formats.uploads.flatMap((format) => format.extensions);
  if (!accepted.includes(extension)) {
    return `${extension || 'Files without an extension'} can't be uploaded. Use ${accepted.join(', ')}.`;
  }
  if (file.size > formats.max_upload_bytes) {
    return `The file is ${formatBytes(file.size)}; the limit is ${formatBytes(formats.max_upload_bytes)}.`;
  }
  if (file.size === 0) {
    return 'The file is empty.';
  }
  return null;
}

/** The plain-text form of a preview cell. Objects are shown as JSON; nothing is parsed as HTML. */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

/** What linking N websites means, in the owner's words. */
export function linkingExplanation(count: number): string {
  if (count === 0) {
    return 'Saved but not used: no chatbot answers from it until you link a website.';
  }
  if (count === 1) {
    return "This website's own database: only its chatbot answers from it.";
  }
  return `Shared: each of the ${String(count)} chatbots answers from it, kept separate per website.`;
}

/** Writes a source into a list, replacing its older state; unknown sources are left out. */
export function replaceSource(list: DataSource[], source: DataSource): DataSource[] {
  return list.map((item) => (item.id === source.id ? source : item));
}
