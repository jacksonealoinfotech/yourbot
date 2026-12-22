import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { HTTP_STATUS } from '@/constants/api.constants';
import { dataSourcesApi } from '@/features/data-sources/api/data-sources.api';
import {
  dataSourceKeys,
  removeDataSource,
  writeDataSource,
} from '@/features/data-sources/hooks/dataSourceCache';
import type {
  ConnectionIn,
  DataSource,
  DataSourceCreate,
  DataSourceListParams,
  DataSourceUpdate,
  DataSourceUpload,
} from '@/features/data-sources/types/data-source.types';
import { notify } from '@/services/notification.service';
import { isApiError } from '@/utils/error.utils';

export { dataSourceKeys } from '@/features/data-sources/hooks/dataSourceCache';

const notFoundIsHandled = (error: unknown) =>
  isApiError(error) && error.status === HTTP_STATUS.NOT_FOUND;

/** The format list only changes with a backend deploy. */
export function useDataSourceFormatsQuery() {
  return useQuery({
    queryKey: dataSourceKeys.formats(),
    queryFn: () => dataSourcesApi.formats(),
    staleTime: 60 * 60 * 1000,
  });
}

export function useDataSourcesQuery(params: DataSourceListParams) {
  return useQuery({
    queryKey: dataSourceKeys.list(params),
    queryFn: () => dataSourcesApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useDataSourceQuery(sourceId: string) {
  return useQuery({
    queryKey: dataSourceKeys.detail(sourceId),
    queryFn: () => dataSourcesApi.get(sourceId),
    meta: { suppressErrorToast: true },
    retry: (failureCount, error) => !notFoundIsHandled(error) && failureCount < 2,
  });
}

/** Reading the schema opens the owner's database, so it is not retried or refetched on focus. */
export function useDataSourceSchemaQuery(sourceId: string) {
  return useQuery({
    queryKey: dataSourceKeys.schema(sourceId),
    queryFn: () => dataSourcesApi.schema(sourceId),
    meta: { suppressErrorToast: true },
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useDataSourcePreviewQuery(sourceId: string, dataset: string | null) {
  return useQuery({
    queryKey: dataSourceKeys.preview(sourceId, dataset ?? ''),
    queryFn: () => dataSourcesApi.preview(sourceId, dataset ?? ''),
    enabled: dataset !== null,
    meta: { suppressErrorToast: true },
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/**
 * Mutations whose variables hold a password or connection string are dropped from the mutation
 * cache as soon as no screen uses them, so the secret does not outlive the form.
 */
const FORGET_SECRETS = { gcTime: 0 } as const;

/** The result (or error) is shown next to the button, not as a toast. */
export function useTestConnectionMutation() {
  return useMutation({
    mutationFn: (connection: ConnectionIn) => dataSourcesApi.test(connection),
    meta: { suppressErrorToast: true },
    ...FORGET_SECRETS,
  });
}

function useWriteCreated() {
  const queryClient = useQueryClient();
  return (source: DataSource) => {
    queryClient.setQueryData(dataSourceKeys.detail(source.id), source);
    void queryClient.invalidateQueries({ queryKey: dataSourceKeys.lists() });
  };
}

export function useCreateDataSourceMutation() {
  const writeCreated = useWriteCreated();
  return useMutation({
    mutationFn: (payload: DataSourceCreate) => dataSourcesApi.create(payload),
    meta: { suppressErrorToast: true },
    ...FORGET_SECRETS,
    onSuccess: writeCreated,
  });
}

export function useUploadDataSourceMutation(onProgress?: (percent: number) => void) {
  const writeCreated = useWriteCreated();
  return useMutation({
    mutationFn: (payload: DataSourceUpload) => dataSourcesApi.upload(payload, onProgress),
    meta: { suppressErrorToast: true },
    onSuccess: writeCreated,
  });
}

/** Errors are shown where the change was made (form, dialog), not as a toast. */
export function useUpdateDataSourceMutation(sourceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DataSourceUpdate) => dataSourcesApi.update(sourceId, payload),
    meta: { suppressErrorToast: true },
    ...FORGET_SECRETS,
    onSuccess: (source, payload) => {
      queryClient.setQueryData(dataSourceKeys.detail(source.id), source);
      writeDataSource(queryClient, source);
      if (payload.datasets || payload.connection) {
        void queryClient.invalidateQueries({ queryKey: dataSourceKeys.schema(source.id) });
      }
    },
  });
}

export function useSyncDataSourceMutation(sourceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => dataSourcesApi.sync(sourceId),
    onSuccess: ({ source, alreadyQueued }) => {
      queryClient.setQueryData(dataSourceKeys.detail(source.id), source);
      writeDataSource(queryClient, source);
      if (alreadyQueued) {
        notify.info('A sync is already queued', 'It starts shortly.');
      } else {
        notify.success('Sync started', 'The data is read again and re-indexed.');
      }
    },
  });
}

/** A 502 means the indexed data could not be removed: the source stays and the dialog says why. */
export function useDeleteDataSourceMutation(sourceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => dataSourcesApi.remove(sourceId),
    meta: { suppressErrorToast: true },
    onSuccess: () => {
      removeDataSource(queryClient, sourceId);
      notify.success('Data source deleted', 'Its data was removed from every linked chatbot.');
    },
  });
}
