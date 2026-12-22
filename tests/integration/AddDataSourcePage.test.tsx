import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES } from '@/constants/route.constants';
import { AddDataSourcePage } from '@/features/data-sources/pages/AddDataSourcePage';
import type {
  ConnectionIn,
  DataSourceCreate,
} from '@/features/data-sources/types/data-source.types';

import { mockDataSource, mockFormats, SOURCE_ID } from '../mocks/data-sources.fixtures';
import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let tested: ConnectionIn[];
let created: DataSourceCreate[];
let uploads: number;

function renderWizard(entry: string = ROUTES.DATA_SOURCE_NEW) {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.DATA_SOURCE_NEW} element={<AddDataSourcePage />} />
      <Route path={ROUTES.DATA_SOURCE_TABLES} element={<p>Tables screen</p>} />
      <Route path={ROUTES.DATA_SOURCE_DETAIL} element={<p>Detail screen</p>} />
    </Routes>,
    { initialEntries: [entry] },
  );
}

async function choosePostgres(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /postgresql/i }));
  await user.type(screen.getByRole('textbox', { name: /^name/i }), 'Shop database');
  await user.type(screen.getByRole('textbox', { name: /^host/i }), 'db.example.com');
  await user.type(screen.getByRole('textbox', { name: /^database/i }), 'shop');
  await user.type(screen.getByRole('textbox', { name: /^username/i }), 'reader');
  await user.type(screen.getByLabelText('Password'), 's3cret-pass');
}

beforeEach(() => {
  tested = [];
  created = [];
  uploads = 0;
  server.use(
    http.get(api(API_ENDPOINTS.DATA_SOURCES.FORMATS), () => HttpResponse.json(mockFormats())),
    http.get(api(API_ENDPOINTS.WEBSITES.LIST), () =>
      HttpResponse.json(paged([mockWebsite({ name: 'Acme Store' })])),
    ),
    http.post(api(API_ENDPOINTS.DATA_SOURCES.TEST), async ({ request }) => {
      tested.push((await request.json()) as ConnectionIn);
      return HttpResponse.json({ ok: true, message: 'Connected.', dataset_count: 3 });
    }),
    http.post(api(API_ENDPOINTS.DATA_SOURCES.LIST), async ({ request }) => {
      created.push((await request.json()) as DataSourceCreate);
      return HttpResponse.json(mockDataSource({ status: 'needs_setup', datasets: [] }), {
        status: HTTP_STATUS.CREATED,
      });
    }),
    http.post(api(API_ENDPOINTS.DATA_SOURCES.UPLOAD), () => {
      uploads += 1;
      return errorEnvelope(
        HTTP_STATUS.BAD_REQUEST,
        'DATA_SOURCE_ERROR',
        "The file couldn't be read as CSV.",
      );
    }),
  );
});

describe('AddDataSourcePage', () => {
  it('lists connections, uploads, refused formats and the size limit from the server', async () => {
    const user = userEvent.setup();
    renderWizard();

    expect(await screen.findByRole('button', { name: /postgresql/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mongodb/i })).toBeInTheDocument();
    expect(screen.getByText(/up to 50 MB/i)).toBeInTheDocument();
    await user.click(screen.getByText(/files we can't import/i));
    expect(await screen.findByText(/sql dump files can't be imported safely/i)).toBeInTheDocument();
  });

  it('tests a connection and shows how many tables were found', async () => {
    const user = userEvent.setup();
    renderWizard();
    await choosePostgres(user);

    // Port is prefilled and SSL is on by default.
    expect(screen.getByRole('spinbutton', { name: /port/i })).toHaveValue('5432');
    expect(screen.getByRole('checkbox', { name: /use ssl/i })).toBeChecked();
    expect(screen.getByText(/connect with a read-only database user/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /test connection/i }));

    expect(await screen.findByText('Connected.')).toBeInTheDocument();
    expect(screen.getByText('3 tables or collections found.')).toBeInTheDocument();
    expect(tested[0]).toEqual({
      kind: 'postgres',
      host: 'db.example.com',
      port: 5432,
      database: 'shop',
      username: 'reader',
      password: 's3cret-pass',
      ssl: true,
    });
  });

  it('shows a failed connection test and the rate limit message', async () => {
    const user = userEvent.setup();
    let calls = 0;
    server.use(
      http.post(api(API_ENDPOINTS.DATA_SOURCES.TEST), () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json({
            ok: false,
            message: 'Wrong username or password.',
            dataset_count: 0,
          });
        }
        return errorEnvelope(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'RATE_LIMIT_EXCEEDED',
          'Too many connection attempts. Try again in a minute.',
          { retry_after_seconds: 42 },
        );
      }),
    );
    renderWizard();
    await choosePostgres(user);

    await user.click(screen.getByRole('button', { name: /test connection/i }));
    expect(await screen.findByText('Wrong username or password.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /test connection/i }));
    expect(
      await screen.findByText('Too many connection attempts. Try again in a minute.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/you can try again in 0:4\d/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /test connection/i })).toBeDisabled();
  });

  it('creates the source with the linked website and goes on to choose tables', async () => {
    const user = userEvent.setup();
    renderWizard(`${ROUTES.DATA_SOURCE_NEW}?website=${WEBSITE_ID}`);
    await choosePostgres(user);

    expect(await screen.findByText(/this website's own database/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /connect and choose tables/i }));

    expect(await screen.findByText('Tables screen')).toBeInTheDocument();
    expect(created[0]).toMatchObject({
      name: 'Shop database',
      website_ids: [WEBSITE_ID],
      sync_interval_hours: 24,
      connection: { kind: 'postgres', host: 'db.example.com', password: 's3cret-pass' },
    });
    expect(created[0]?.datasets).toBeUndefined();
    expect(SOURCE_ID).toBeTruthy();
  });

  it('asks MongoDB for a connection string instead of host and password', async () => {
    const user = userEvent.setup();
    renderWizard();
    await user.click(await screen.findByRole('button', { name: /mongodb/i }));

    expect(screen.queryByRole('textbox', { name: /^host/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /test connection/i }));
    expect(
      await screen.findByText(/starts with mongodb:\/\/ or mongodb\+srv:\/\//i),
    ).toBeInTheDocument();
    expect(tested).toHaveLength(0);
  });

  it('refuses a .sql file with the server explanation before uploading', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderWizard();
    await user.click(await screen.findByRole('button', { name: /choose a file/i }));

    const input = screen.getByLabelText(/backup file/i);
    expect(input).toHaveAttribute('accept', '.sqlite,.sqlite3,.db,.csv,.tsv,.json,.jsonl,.ndjson');
    await user.upload(
      input,
      new File(['DROP TABLE x;'], 'backup.sql', { type: 'application/sql' }),
    );

    expect(await screen.findByText(/sql dump files can't be imported safely/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upload/i })).toBeDisabled();
    expect(uploads).toBe(0);
  });

  it('shows the server message when an uploaded file cannot be read', async () => {
    const user = userEvent.setup();
    renderWizard();
    await user.click(await screen.findByRole('button', { name: /choose a file/i }));

    await user.upload(
      screen.getByLabelText(/backup file/i),
      new File(['a,b\n1,2'], 'prices.csv', { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: /upload/i }));

    expect(await screen.findByText("The file couldn't be read as CSV.")).toBeInTheDocument();
    await waitFor(() => {
      expect(uploads).toBe(1);
    });
  });
});
