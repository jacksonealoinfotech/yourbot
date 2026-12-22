import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { dataSourcePath, ROUTES } from '@/constants/route.constants';
import { DataSourceDetailPage } from '@/features/data-sources/pages/DataSourceDetailPage';
import type { DataSource, DataSourceUpdate } from '@/features/data-sources/types/data-source.types';

import { mockDataSource, SOURCE_ID } from '../mocks/data-sources.fixtures';
import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let source: DataSource;
let patches: DataSourceUpdate[];

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.DATA_SOURCE_DETAIL} element={<DataSourceDetailPage />} />
      <Route path={ROUTES.DATA_SOURCES} element={<p>List screen</p>} />
    </Routes>,
    { initialEntries: [dataSourcePath(SOURCE_ID)] },
  );
}

function dialogWithHeading(name: RegExp): HTMLElement {
  const dialog = screen.getByRole('heading', { name }).closest<HTMLElement>('[role="dialog"]');
  if (!dialog) {
    throw new Error('No dialog');
  }
  return dialog;
}

beforeEach(() => {
  source = mockDataSource();
  patches = [];
  server.use(
    http.get(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), () => HttpResponse.json(source)),
    http.get(api(API_ENDPOINTS.WEBSITES.LIST), () =>
      HttpResponse.json(paged([mockWebsite({ name: 'Acme Store' })])),
    ),
    http.patch(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), async ({ request }) => {
      const body = (await request.json()) as DataSourceUpdate;
      patches.push(body);
      source = { ...source, ...body, connection: source.connection } as DataSource;
      return HttpResponse.json(source);
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DataSourceDetailPage', () => {
  it('shows the status, counts and connection display, never a password', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Shop database' })).toBeInTheDocument();
    expect(screen.getAllByText('reader@db.example.com:5432/shop').length).toBeGreaterThan(0);
    expect(screen.getByText('1,200')).toBeInTheDocument();
    expect(screen.getByText("This website's own database")).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /automatic sync/i })).toBeInTheDocument();
    expect(screen.getByText('products')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/password\s*[:=]/i);
  });

  it('has no schedule for an uploaded file', async () => {
    source = mockDataSource({
      kind: 'sqlite_file',
      connection: null,
      upload: { filename: 'shop.sqlite', size_bytes: 3 * 1024 * 1024 },
      sync_interval_hours: 0,
    });
    renderPage();

    expect(await screen.findByText('shop.sqlite (3 MB)')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /automatic sync/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /replace connection details/i }),
    ).not.toBeInTheDocument();
  });

  it('says when a sync was already queued', async () => {
    const user = userEvent.setup();
    const info = vi.spyOn(toast, 'info');
    server.use(
      http.post(api(API_ENDPOINTS.DATA_SOURCES.SYNC(SOURCE_ID)), () =>
        HttpResponse.json(mockDataSource({ status: 'pending' }), { status: HTTP_STATUS.OK }),
      ),
    );
    renderPage();

    await user.click(await screen.findByRole('button', { name: /sync now/i }));

    await vi.waitFor(() => {
      expect(info).toHaveBeenCalledWith('A sync is already queued', expect.anything());
    });
    expect(await screen.findByText('Queued')).toBeInTheDocument();
  });

  it('warns before unlinking a website, then saves the new links', async () => {
    const user = userEvent.setup();
    renderPage();

    const select = await screen.findByRole('combobox', { name: /linked websites/i });
    const linked = select.closest('.ant-select');
    const remove = linked?.querySelector<HTMLElement>('.ant-select-selection-item-remove');
    if (!remove) {
      throw new Error('No linked website tag');
    }
    await user.click(remove);

    expect(await screen.findByText(/unlinking removes the data immediately/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /save links/i }));
    const dialog = dialogWithHeading(/unlink websites\?/i);
    await user.click(within(dialog).getByRole('button', { name: /^unlink$/i }));

    await vi.waitFor(() => {
      expect(patches).toEqual([{ website_ids: [] }]);
    });
  });

  it('keeps the source and shows why when the index cannot be cleaned (502)', async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), () =>
        errorEnvelope(
          502,
          'EXTERNAL_SERVICE_ERROR',
          'Search index: Could not remove this data right now. Please try again.',
        ),
      ),
    );
    renderPage();

    await user.click(await screen.findByRole('button', { name: /delete/i }));
    const dialog = dialogWithHeading(/delete shop database\?/i);
    expect(
      within(dialog).getByText('This removes the data from every linked chatbot.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

    expect(
      await within(dialog).findByText(
        /search index: could not remove this data right now\. please try again\. the data source was kept\./i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('List screen')).not.toBeInTheDocument();
  });

  it('goes back to the list after a delete', async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(api(API_ENDPOINTS.DATA_SOURCES.BY_ID(SOURCE_ID)), () =>
        HttpResponse.json({ message: 'Data source deleted.' }),
      ),
    );
    renderPage();

    await user.click(await screen.findByRole('button', { name: /delete/i }));
    await user.click(
      within(dialogWithHeading(/delete shop database\?/i)).getByRole('button', {
        name: /^delete$/i,
      }),
    );
    expect(await screen.findByText('List screen')).toBeInTheDocument();
  });

  it('replaces credentials and clears the password from the form', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /replace connection details/i }));
    const heading = await screen.findByText('Replace connection details', {
      selector: '.ant-modal-title',
    });
    const dialog = heading.closest<HTMLElement>('[role="dialog"]');
    if (!dialog) {
      throw new Error('No dialog');
    }
    expect(within(dialog).getByRole('textbox', { name: /^host/i })).toHaveValue('db.example.com');
    const password = within(dialog).getByLabelText('Password');
    expect(password).toHaveValue('');
    expect(password).toHaveAttribute('type', 'password');
    await user.type(password, 'n3w-pass');
    await user.click(within(dialog).getByRole('button', { name: /save connection/i }));

    await vi.waitFor(() => {
      expect(patches[0]?.connection).toMatchObject({ kind: 'postgres', password: 'n3w-pass' });
    });
    // The dialog closes (antd keeps it rendered while it animates out) with the field wiped.
    await vi.waitFor(() => {
      expect(dialog.className).toMatch(/leave/);
    });
    expect(password).toHaveValue('');
    expect(WEBSITE_ID).toBeTruthy();
  });
});
