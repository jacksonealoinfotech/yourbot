import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { dataSourceTablesPath, ROUTES } from '@/constants/route.constants';
import { DataSourceTablesPage } from '@/features/data-sources/pages/DataSourceTablesPage';
import type { DataSourceUpdate } from '@/features/data-sources/types/data-source.types';

import { mockDataSource, mockSchema, SOURCE_ID } from '../mocks/data-sources.fixtures';
import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let patches: DataSourceUpdate[];

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.DATA_SOURCE_TABLES} element={<DataSourceTablesPage />} />
      <Route path={ROUTES.DATA_SOURCE_DETAIL} element={<p>Detail screen</p>} />
    </Routes>,
    { initialEntries: [dataSourceTablesPath(SOURCE_ID)] },
  );
}

function datasetRow(name: string): HTMLElement {
  const row = screen.getByRole('checkbox', { name }).closest('li');
  if (!row) {
    throw new Error(`No row for ${name}`);
  }
  return row;
}

beforeEach(() => {
  patches = [];
  server.use(
    http.get(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), () =>
      HttpResponse.json(mockDataSource({ status: 'needs_setup', datasets: [] })),
    ),
    http.get(api(API_ENDPOINTS.DATA_SOURCES.SCHEMA(SOURCE_ID)), () =>
      HttpResponse.json(mockSchema()),
    ),
    http.patch(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), async ({ request }) => {
      const body = (await request.json()) as DataSourceUpdate;
      patches.push(body);
      return HttpResponse.json(mockDataSource({ status: 'pending' }));
    }),
  );
});

describe('DataSourceTablesPage', () => {
  it('locks columns that look like secrets', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: 'customers' }));
    const blocked = within(datasetRow('customers')).getByRole('checkbox', {
      name: /password_hash.*looks like a secret, never synced/i,
    });
    expect(blocked).toBeDisabled();
    expect(blocked).not.toBeChecked();
    expect(within(datasetRow('customers')).getByRole('checkbox', { name: /^name/ })).toBeChecked();
  });

  it('saves the chosen tables; all allowed columns are sent as an empty list', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: 'products' }));
    await user.type(within(datasetRow('products')).getByRole('textbox'), 'Products and prices');
    await user.click(await screen.findByRole('checkbox', { name: 'customers' }));
    await user.click(within(datasetRow('customers')).getByRole('checkbox', { name: /^name/ }));
    await user.click(screen.getByRole('button', { name: /save and sync/i }));

    // A ticked table without columns is caught before sending.
    expect(await screen.findByText(/choose at least one column in customers/i)).toBeInTheDocument();
    expect(patches).toHaveLength(0);

    await user.click(screen.getByRole('checkbox', { name: 'customers' }));
    await user.click(screen.getByRole('button', { name: /save and sync/i }));

    expect(await screen.findByText('Detail screen')).toBeInTheDocument();
    expect(patches[0]).toEqual({
      datasets: [{ name: 'products', label: 'Products and prices', columns: [] }],
    });
  });

  it('sends only the ticked columns when some are left out', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: 'products' }));
    await user.click(within(datasetRow('products')).getByRole('checkbox', { name: /^price/ }));
    await user.click(screen.getByRole('button', { name: /save and sync/i }));

    await screen.findByText('Detail screen');
    expect(patches[0]?.datasets?.[0]).toEqual({
      name: 'products',
      label: null,
      columns: ['id', 'title'],
    });
  });

  it('shows the server message when the selection is refused (422)', async () => {
    const user = userEvent.setup();
    server.use(
      http.patch(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), () =>
        errorEnvelope(
          HTTP_STATUS.UNPROCESSABLE_ENTITY,
          'VALIDATION_ERROR',
          "Unknown column(s) in 'products': price.",
        ),
      ),
    );
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: 'products' }));
    await user.click(screen.getByRole('button', { name: /save and sync/i }));

    expect(await screen.findByText("Unknown column(s) in 'products': price.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reload tables/i })).toBeInTheDocument();
    expect(screen.queryByText('Detail screen')).not.toBeInTheDocument();
  });

  it('says when only the first tables are listed, and previews rows as plain text', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(api(API_ENDPOINTS.DATA_SOURCES.SCHEMA(SOURCE_ID)), () =>
        HttpResponse.json(mockSchema({ truncated: true })),
      ),
      http.get(api(API_ENDPOINTS.DATA_SOURCES.PREVIEW(SOURCE_ID)), ({ request }) =>
        HttpResponse.json({
          dataset: new URL(request.url).searchParams.get('dataset'),
          columns: ['id', 'title'],
          rows: [{ id: 1, title: '<img src=x onerror=alert(1)>' }],
        }),
      ),
    );
    renderPage();

    expect(await screen.findByText(/only the first tables are listed/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Preview products' }));

    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});
