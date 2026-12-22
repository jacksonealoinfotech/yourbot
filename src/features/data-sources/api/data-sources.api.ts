import type { AxiosProgressEvent } from 'axios';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import type {
  ConnectionIn,
  ConnectionTestResult,
  DataSource,
  DataSourceCreate,
  DataSourceListParams,
  DataSourceUpdate,
  DataSourceUpload,
  FormatsResponse,
  PreviewResponse,
  SchemaResponse,
  SyncResult,
} from '@/features/data-sources/types/data-source.types';
import { apiClient } from '@/lib/axios';
import type { MessageResponse, PaginatedResponse } from '@/types';

export const dataSourcesApi = {
  async formats(): Promise<FormatsResponse> {
    const response = await apiClient.get<FormatsResponse>(API_ENDPOINTS.DATA_SOURCES.FORMATS);
    return response.data;
  },

  /** Tests connection details without saving them. Rate limited per minute. */
  async test(connection: ConnectionIn): Promise<ConnectionTestResult> {
    const response = await apiClient.post<ConnectionTestResult>(
      API_ENDPOINTS.DATA_SOURCES.TEST,
      connection,
    );
    return response.data;
  },

  async create(payload: DataSourceCreate): Promise<DataSource> {
    const response = await apiClient.post<DataSource>(API_ENDPOINTS.DATA_SOURCES.LIST, payload);
    return response.data;
  },

  /** Uploads a backup file. `website_ids` is sent once per ID, as the backend expects. */
  async upload(
    { file, name, website_ids }: DataSourceUpload,
    onProgress?: (percent: number) => void,
  ): Promise<DataSource> {
    const body = new FormData();
    body.append('file', file);
    if (name) {
      body.append('name', name);
    }
    for (const websiteId of website_ids) {
      body.append('website_ids', websiteId);
    }
    const response = await apiClient.post<DataSource>(API_ENDPOINTS.DATA_SOURCES.UPLOAD, body, {
      // The client defaults to JSON; this makes axios send the FormData as multipart.
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress
        ? (event: AxiosProgressEvent) => {
            if (event.total) {
              onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
            }
          }
        : undefined,
    });
    return response.data;
  },

  async list(params: DataSourceListParams): Promise<PaginatedResponse<DataSource>> {
    const response = await apiClient.get<PaginatedResponse<DataSource>>(
      API_ENDPOINTS.DATA_SOURCES.LIST,
      { params },
    );
    return response.data;
  },

  async get(sourceId: string): Promise<DataSource> {
    const response = await apiClient.get<DataSource>(API_ENDPOINTS.DATA_SOURCES.BY_ID(sourceId));
    return response.data;
  },

  async schema(sourceId: string): Promise<SchemaResponse> {
    const response = await apiClient.get<SchemaResponse>(
      API_ENDPOINTS.DATA_SOURCES.SCHEMA(sourceId),
    );
    return response.data;
  },

  async preview(sourceId: string, dataset: string): Promise<PreviewResponse> {
    const response = await apiClient.get<PreviewResponse>(
      API_ENDPOINTS.DATA_SOURCES.PREVIEW(sourceId),
      { params: { dataset } },
    );
    return response.data;
  },

  async update(sourceId: string, payload: DataSourceUpdate): Promise<DataSource> {
    const response = await apiClient.patch<DataSource>(
      API_ENDPOINTS.DATA_SOURCES.BY_ID(sourceId),
      payload,
    );
    return response.data;
  },

  async sync(sourceId: string): Promise<SyncResult> {
    const response = await apiClient.post<DataSource>(API_ENDPOINTS.DATA_SOURCES.SYNC(sourceId));
    return { source: response.data, alreadyQueued: response.status === HTTP_STATUS.OK };
  },

  async remove(sourceId: string): Promise<MessageResponse> {
    const response = await apiClient.delete<MessageResponse>(
      API_ENDPOINTS.DATA_SOURCES.BY_ID(sourceId),
    );
    return response.data;
  },
};
