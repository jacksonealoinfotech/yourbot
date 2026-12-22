/** Data source shapes, matching `docs/backend/openapi.json` (snake_case). */

/** Backend `DataSourceKind`. */
export type DataSourceKind =
  'postgres' | 'mysql' | 'mongodb' | 'sqlite_file' | 'csv_file' | 'json_file';

/** Kinds that are live database connections (the rest are uploaded files). */
export type ConnectionKind = Extract<DataSourceKind, 'postgres' | 'mysql' | 'mongodb'>;

/** Backend `DataSourceStatus`. */
export type DataSourceStatus = 'needs_setup' | 'pending' | 'syncing' | 'ready' | 'failed';

/**
 * Backend `sharing`: `dedicated` (one website), `shared` (several) or `unlinked` (none).
 * Typed loosely because the backend declares it as a plain string.
 */
export type DataSourceSharing = 'dedicated' | 'shared' | 'unlinked' | (string & {});

/** Backend `FormatInfo`. */
export interface FormatInfo {
  kind: DataSourceKind;
  title: string;
  extensions: string[];
  recommended_for: string;
}

/** Backend `FormatsResponse`. `refused` maps an extension (`.sql`) to why it is refused. */
export interface FormatsResponse {
  connections: FormatInfo[];
  uploads: FormatInfo[];
  refused: Record<string, string>;
  max_upload_bytes: number;
}

/** Backend `ConnectionIn`. Secrets live only in the request; they are never returned. */
export interface ConnectionIn {
  kind: DataSourceKind;
  host?: string | null;
  port?: number | null;
  database?: string | null;
  username?: string | null;
  password?: string | null;
  uri?: string | null;
  ssl?: boolean;
}

/** Backend `ConnectionTestResult`. */
export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  dataset_count: number;
}

/** Backend `DatasetSelectionIn`. Empty `columns` means every allowed column. */
export interface DatasetSelectionIn {
  name: string;
  label?: string | null;
  columns?: string[];
  max_rows?: number | null;
}

/** Backend `DatasetSelectionOut`. */
export interface DatasetSelectionOut {
  name: string;
  label: string | null;
  columns: string[];
  max_rows: number | null;
}

/** Backend `DataSourceCreate`. */
export interface DataSourceCreate {
  name: string;
  connection: ConnectionIn;
  website_ids?: string[];
  datasets?: DatasetSelectionIn[] | null;
  sync_interval_hours?: number;
}

/** Backend `DataSourceUpdate`: every field optional. */
export interface DataSourceUpdate {
  name?: string;
  website_ids?: string[];
  datasets?: DatasetSelectionIn[];
  sync_interval_hours?: number;
  connection?: ConnectionIn;
}

/** Backend `ConnectionInfoOut`. `display` is the only connection text the UI shows. */
export interface ConnectionInfoOut {
  host: string | null;
  port: number | null;
  database: string | null;
  username: string | null;
  ssl: boolean;
  display: string | null;
}

/** Backend `UploadInfoOut`. */
export interface UploadInfoOut {
  filename: string;
  size_bytes: number;
}

/** Backend `DataSourceResponse`. */
export interface DataSource {
  id: string;
  owner_id: string;
  name: string;
  kind: DataSourceKind;
  website_ids: string[];
  sharing: DataSourceSharing;
  connection: ConnectionInfoOut | null;
  upload: UploadInfoOut | null;
  datasets: DatasetSelectionOut[];
  status: DataSourceStatus;
  current_stage: string | null;
  rows_synced: number;
  chunks_indexed: number;
  error_message: string | null;
  last_synced_at: string | null;
  sync_interval_hours: number;
  next_sync_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Backend `ColumnOut`. `blocked` columns look like secrets and can never be synced. */
export interface SchemaColumn {
  name: string;
  type: string | null;
  blocked: boolean;
  selected: boolean;
}

/** Backend `DatasetOut`. */
export interface SchemaDataset {
  name: string;
  estimated_rows: number | null;
  selected: boolean;
  label: string | null;
  columns: SchemaColumn[];
}

/** Backend `SchemaResponse`. `truncated` means only the first tables are listed. */
export interface SchemaResponse {
  data_source_id: string | null;
  datasets: SchemaDataset[];
  truncated: boolean;
}

/** Backend `PreviewResponse`: a few rows of one table, values as the database gave them. */
export interface PreviewResponse {
  dataset: string;
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface DataSourceListParams {
  website_id?: string;
  page?: number;
  page_size?: number;
}

/** Fields of the upload form (`multipart/form-data`). */
export interface DataSourceUpload {
  file: File;
  name?: string;
  website_ids: string[];
}

/** `POST /sync` answers 202 when queued and 200 when a sync was already queued. */
export interface SyncResult {
  source: DataSource;
  alreadyQueued: boolean;
}
