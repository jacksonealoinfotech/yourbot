import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES } from '@/constants/route.constants';
import { WebsitesPage } from '@/features/websites/pages/WebsitesPage';
import type { Website } from '@/features/websites/types/website.types';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockWebsite } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const LIST_URL = `${baseUrl}${API_ENDPOINTS.WEBSITES.LIST}`;

let websites: Website[];
let failing: boolean;

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITES} element={<WebsitesPage />} />
      <Route path={ROUTES.WEBSITE_NEW} element={<p>Add website form</p>} />
      <Route path={`${ROUTES.WEBSITES}/:websiteId/*`} element={<p>Website detail</p>} />
    </Routes>,
    { initialEntries: [ROUTES.WEBSITES] },
  );
}

beforeEach(() => {
  websites = [
    mockWebsite({ name: 'Acme Store', page_count: 1234 }),
    mockWebsite({
      id: 'site-2',
      name: 'Blocked shop',
      domain: 'shop.example',
      root_url: 'https://shop.example/',
      status: 'partially_ready',
      is_suspended: true,
      suspended_reason: 'Reported for abuse',
    }),
  ];
  failing = false;
  server.use(
    http.get(LIST_URL, () => {
      // Fails until the test clears the flag (the query client retries a failed load).
      if (failing) {
        return errorEnvelope(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'INTERNAL_ERROR', 'Database down.');
      }
      return HttpResponse.json(paged(websites));
    }),
  );
});

describe('WebsitesPage', () => {
  it('lists websites with status, counts and the suspension reason', async () => {
    renderPage();

    const row = (await screen.findByRole('link', { name: 'Acme Store' })).closest('tr');
    if (!row) {
      throw new Error('No row');
    }
    expect(within(row).getByText('Ready')).toBeInTheDocument();
    expect(within(row).getByText('1,234')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: /example\.com/ })).toBeInTheDocument();

    const suspended = screen.getByRole('link', { name: 'Blocked shop' }).closest('tr');
    if (!suspended) {
      throw new Error('No row');
    }
    expect(within(suspended).getByText('Partially ready')).toBeInTheDocument();
    expect(within(suspended).getByText(/suspended/i)).toHaveTextContent('Reported for abuse');
  });

  it('opens a website', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('link', { name: 'Blocked shop' }));
    expect(await screen.findByText('Website detail')).toBeInTheDocument();
  });

  it('invites to add the first website when there is none', async () => {
    websites = [];
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('No websites yet')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /add website/i })[0] as HTMLElement);
    expect(await screen.findByText('Add website form')).toBeInTheDocument();
  });

  it('shows the error and retries', async () => {
    failing = true;
    const user = userEvent.setup();
    renderPage();

    // Server errors show a safe generic message, never the server's internals.
    expect(
      await screen.findByText('A server error occurred. Please try again shortly.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Database down.')).not.toBeInTheDocument();
    failing = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Acme Store' })).toBeInTheDocument();
    });
  });
});
