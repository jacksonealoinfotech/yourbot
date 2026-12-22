import { act, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { ROUTES } from '@/constants/route.constants';
import { DataSourcesPage } from '@/features/data-sources/pages/DataSourcesPage';
import { registerDataSourceRealtimeHandlers } from '@/features/data-sources/realtime/data-sources.realtime';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { mockDataSource } from '../mocks/data-sources.fixtures';
import { baseUrl } from '../mocks/handlers';
import { paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let sources: DataSource[];
let unregister: (() => void) | undefined;

function renderPage() {
  const result = renderWithProviders(
    <Routes>
      <Route path={ROUTES.DATA_SOURCES} element={<DataSourcesPage />} />
      <Route path={ROUTES.DATA_SOURCE_NEW} element={<p>Wizard</p>} />
    </Routes>,
    { initialEntries: [ROUTES.DATA_SOURCES] },
  );
  unregister = registerDataSourceRealtimeHandlers(result.queryClient);
  return result;
}

function rowOf(name: string): HTMLElement {
  const row = screen.getByRole('link', { name }).closest('tr');
  if (!row) {
    throw new Error(`No row for ${name}`);
  }
  return row;
}

beforeEach(() => {
  sources = [
    mockDataSource({ id: 'ds-setup', name: 'New shop db', status: 'needs_setup', datasets: [] }),
    mockDataSource({
      id: 'ds-pending',
      name: 'Queued db',
      status: 'pending',
      sharing: 'shared',
      website_ids: [WEBSITE_ID, 'other-site'],
    }),
    mockDataSource({
      id: 'ds-sync',
      name: 'Syncing db',
      status: 'syncing',
      current_stage: 'Reading products',
    }),
    mockDataSource({
      id: 'ds-ready',
      name: 'Ready db',
      status: 'ready',
      sharing: 'unlinked',
      website_ids: [],
    }),
    mockDataSource({
      id: 'ds-warn',
      name: 'Warned db',
      status: 'ready',
      error_message: "Table 'stock' was removed.",
    }),
    mockDataSource({
      id: 'ds-failed',
      name: 'Broken db',
      status: 'failed',
      error_message: 'Wrong username or password.',
      kind: 'csv_file',
      connection: null,
      upload: { filename: 'prices.csv', size_bytes: 2048 },
    }),
  ];
  server.use(
    http.get(api(API_ENDPOINTS.DATA_SOURCES.LIST), () => HttpResponse.json(paged(sources))),
    http.get(api(API_ENDPOINTS.WEBSITES.LIST), () =>
      HttpResponse.json(paged([mockWebsite({ name: 'Acme Store' })])),
    ),
  );
});

afterEach(() => {
  unregister?.();
  unregister = undefined;
  vi.restoreAllMocks();
});

describe('DataSourcesPage', () => {
  it('shows each status with its stage, error or warning, and how it is shared', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'New shop db' });

    expect(within(rowOf('New shop db')).getAllByText('Choose tables')).toHaveLength(2);
    expect(within(rowOf('Queued db')).getByText('Queued')).toBeInTheDocument();
    expect(within(rowOf('Queued db')).getByText('Shared between websites')).toBeInTheDocument();
    expect(within(rowOf('Syncing db')).getByText('Syncing')).toBeInTheDocument();
    expect(within(rowOf('Syncing db')).getByText('Reading products')).toBeInTheDocument();
    expect(
      within(rowOf('Syncing db')).getByText("This website's own database"),
    ).toBeInTheDocument();
    expect(within(rowOf('Syncing db')).getByText('Acme Store')).toBeInTheDocument();
    expect(within(rowOf('Ready db')).getByText('Ready')).toBeInTheDocument();
    expect(within(rowOf('Ready db')).getByText('Not used by any chatbot')).toBeInTheDocument();
    expect(
      within(rowOf('Warned db')).getByText(/warning: table 'stock' was removed/i),
    ).toBeInTheDocument();
    expect(within(rowOf('Broken db')).getByText('Failed')).toBeInTheDocument();
    expect(within(rowOf('Broken db')).getByText('Wrong username or password.')).toBeInTheDocument();
    // Only `display` or the file name is shown as the origin.
    expect(within(rowOf('Broken db')).getByText(/prices\.csv/)).toBeInTheDocument();
    expect(
      within(rowOf('Ready db')).getByText(/reader@db\.example\.com:5432\/shop/),
    ).toBeInTheDocument();
  });

  it('offers to add one when there is none', async () => {
    sources = [];
    renderPage();
    expect(await screen.findByText('No data sources yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /add data source/i })).toHaveLength(2);
  });

  it('follows a sync live and announces when it is ready', async () => {
    const success = vi.spyOn(toast, 'success');
    renderPage();
    await screen.findByText('Reading products');
    const syncing = sources[2];
    if (!syncing) {
      throw new Error('fixture');
    }

    act(() => {
      realtimeEvents.emit({
        type: 'data_source.updated',
        id: 'evt-1',
        ts: '2026-12-22T09:00:01Z',
        data: {
          data_source_id: syncing.id,
          data_source: {
            ...syncing,
            current_stage: 'Indexing 40 of 85 chunks',
            updated_at: '2026-12-22T09:00:01Z',
          },
        },
      });
    });
    expect(
      await within(rowOf('Syncing db')).findByText('Indexing 40 of 85 chunks'),
    ).toBeInTheDocument();
    expect(success).not.toHaveBeenCalled();

    act(() => {
      realtimeEvents.emit({
        type: 'data_source.updated',
        id: 'evt-2',
        ts: '2026-12-22T09:00:05Z',
        data: {
          data_source_id: syncing.id,
          data_source: {
            ...syncing,
            status: 'ready',
            current_stage: null,
            rows_synced: 4321,
            updated_at: '2026-12-22T09:00:05Z',
          },
        },
      });
    });
    expect(await within(rowOf('Syncing db')).findByText('Ready')).toBeInTheDocument();
    expect(success).toHaveBeenCalledTimes(1);
    const [title, options] = success.mock.calls[0] ?? [];
    expect(title).toBe('Syncing db is ready');
    expect(options?.description).toContain('4,321 rows synced');

    // A late, older progress event does not bring the sync back.
    act(() => {
      realtimeEvents.emit({
        type: 'data_source.updated',
        id: 'evt-0',
        ts: '2026-12-22T09:00:00Z',
        data: {
          data_source_id: syncing.id,
          data_source: {
            ...syncing,
            current_stage: 'Reading products',
            updated_at: '2026-12-22T09:00:00Z',
          },
        },
      });
    });
    expect(within(rowOf('Syncing db')).getByText('Ready')).toBeInTheDocument();
  });

  it('removes a deleted source from the list', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'Ready db' });
    sources = sources.filter((source) => source.id !== 'ds-ready');

    act(() => {
      realtimeEvents.emit({
        type: 'data_source.deleted',
        id: 'evt-del',
        ts: '2026-12-22T09:00:00Z',
        data: { data_source_id: 'ds-ready' },
      });
    });
    await vi.waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Ready db' })).not.toBeInTheDocument();
    });
  });
});
