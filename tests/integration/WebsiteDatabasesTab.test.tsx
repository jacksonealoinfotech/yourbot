import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { WebsiteDatabasesTab } from '@/features/data-sources/pages/WebsiteDatabasesTab';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';

import { mockDataSource } from '../mocks/data-sources.fixtures';
import { baseUrl } from '../mocks/handlers';
import { paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let listParams: URLSearchParams[];

function WizardProbe() {
  const location = useLocation();
  return <p>Wizard {location.search}</p>;
}

beforeEach(() => {
  listParams = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () =>
      HttpResponse.json(mockWebsite({ name: 'Acme Store' })),
    ),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.WEBSITES.LIST), () =>
      HttpResponse.json(paged([mockWebsite({ name: 'Acme Store' })])),
    ),
    http.get(api(API_ENDPOINTS.DATA_SOURCES.LIST), ({ request }) => {
      listParams.push(new URL(request.url).searchParams);
      return HttpResponse.json(paged([mockDataSource({ name: 'Shop database' })]));
    }),
  );
});

describe('WebsiteDatabasesTab', () => {
  it('lists the sources linked to this website and adds new ones pre-linked', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
          <Route path={WEBSITE_TABS.DATABASES} element={<WebsiteDatabasesTab />} />
        </Route>
        <Route path={ROUTES.DATA_SOURCE_NEW} element={<WizardProbe />} />
      </Routes>,
      { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.DATABASES)] },
    );

    expect(await screen.findByRole('link', { name: 'Shop database' })).toBeInTheDocument();
    expect(listParams[0]?.get('website_id')).toBe(WEBSITE_ID);
    expect(listParams[0]?.get('page_size')).toBe('20');

    await user.click(screen.getByRole('button', { name: /add data source/i }));
    expect(await screen.findByText(`Wizard ?website=${WEBSITE_ID}`)).toBeInTheDocument();
  });
});
