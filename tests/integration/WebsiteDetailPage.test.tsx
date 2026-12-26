import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Navigate, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { WebsiteContactsTab } from '@/features/websites/pages/tabs/WebsiteContactsTab';
import { WebsiteIndexingTab } from '@/features/websites/pages/tabs/WebsiteIndexingTab';
import { WebsiteOverviewTab } from '@/features/websites/pages/tabs/WebsiteOverviewTab';
import { WebsitePagesTab } from '@/features/websites/pages/tabs/WebsitePagesTab';
import { WebsiteSettingsTab } from '@/features/websites/pages/tabs/WebsiteSettingsTab';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import type { Website } from '@/features/websites/types/website.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockJob, mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const PAGE_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const api = (path: string) => `${baseUrl}${path}`;

function renderDetail(path: string) {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITES} element={<h1>Websites list</h1>} />
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route index element={<Navigate to={WEBSITE_TABS.OVERVIEW} replace />} />
        <Route path={WEBSITE_TABS.OVERVIEW} element={<WebsiteOverviewTab />} />
        <Route path={WEBSITE_TABS.INDEXING} element={<WebsiteIndexingTab />} />
        <Route path={WEBSITE_TABS.PAGES} element={<WebsitePagesTab />} />
        <Route path={WEBSITE_TABS.CONTACTS} element={<WebsiteContactsTab />} />
        <Route path={WEBSITE_TABS.SETTINGS} element={<WebsiteSettingsTab />} />
      </Route>
    </Routes>,
    { initialEntries: [path] },
  );
}

let website: Website;

beforeEach(() => {
  website = mockWebsite();
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.STARTER_QUESTIONS(WEBSITE_ID)), () =>
      HttpResponse.json({ questions: ['What do you offer?'], is_default: true }),
    ),
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(website)),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () =>
      HttpResponse.json(
        mockStatus(
          mockJob({
            status: 'COMPLETED',
            total_pages_discovered: 42,
            pages_crawled: 42,
            pages_processed: 42,
            started_at: '2026-12-20T08:58:00Z',
            completed_at: '2026-12-20T09:00:00Z',
          }),
        ),
      ),
    ),
  );
});

describe('WebsiteDetailPage', () => {
  it('shows a not-found state for a missing website', async () => {
    server.use(
      http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () =>
        errorEnvelope(HTTP_STATUS.NOT_FOUND, 'RESOURCE_NOT_FOUND', 'Website not found.'),
      ),
    );
    renderDetail(websitePath(WEBSITE_ID));

    expect(await screen.findByText('Website not found')).toBeInTheDocument();
  });

  it('opens on the overview with counts and the latest job', async () => {
    renderDetail(`${ROUTES.WEBSITES}/${WEBSITE_ID}`);

    expect(
      await screen.findByRole('heading', { name: 'example.com', level: 1 }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Pages indexed')).toBeInTheDocument();
    expect(screen.getByText('310')).toBeInTheDocument();
    expect(await screen.findByText('Completed')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  });

  it('warns that a suspended website cannot be refreshed', async () => {
    website = mockWebsite({ is_suspended: true, suspended_reason: 'Abuse report under review.' });
    renderDetail(websitePath(WEBSITE_ID));

    expect(await screen.findByText('This website is suspended')).toBeInTheDocument();
    expect(screen.getAllByText('Abuse report under review.').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /^refresh$/i })).toBeDisabled();
  });

  it('switches tabs through the URL and lists the contacts', async () => {
    server.use(
      http.get(api(API_ENDPOINTS.WEBSITES.CONTACTS(WEBSITE_ID)), () =>
        HttpResponse.json([
          {
            id: 'c1',
            contact_type: 'email',
            value: 'hello@example.com',
            label: 'Support',
            source_url: 'https://example.com/contact',
            discovered_via: 'mailto_link',
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    renderDetail(websitePath(WEBSITE_ID));

    await user.click(await screen.findByRole('tab', { name: 'Contacts' }));

    expect(await screen.findByText('hello@example.com')).toBeInTheDocument();
    expect(
      screen.getByText(/the only contact details your chatbot will ever offer/i),
    ).toBeInTheDocument();
  });

  it('opens a page from the URL and shows its content as plain text', async () => {
    server.use(
      http.get(api(API_ENDPOINTS.WEBSITES.PAGES(WEBSITE_ID)), () =>
        HttpResponse.json({
          items: [],
          meta: {
            page: 1,
            page_size: 20,
            total_items: 0,
            total_pages: 1,
            has_next: false,
            has_previous: false,
          },
        }),
      ),
      http.get(api(API_ENDPOINTS.WEBSITES.PAGE(WEBSITE_ID, PAGE_ID)), () =>
        HttpResponse.json({
          id: PAGE_ID,
          url: 'https://example.com/pricing',
          title: 'Pricing',
          status: 'indexed',
          http_status: 200,
          depth: 1,
          chunk_count: 4,
          error_message: null,
          last_crawled_at: '2026-12-20T09:00:00Z',
          last_indexed_at: '2026-12-20T09:00:00Z',
          description: null,
          headings: ['Plans'],
          content: '<img src=x onerror=alert(1)> Plans start at $10.',
          content_hash: 'abc',
        }),
      ),
    );
    renderDetail(`${websitePath(WEBSITE_ID, WEBSITE_TABS.PAGES)}?pageId=${PAGE_ID}`);

    const content = await screen.findByText(/plans start at \$10/i);
    expect(content.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  it('saves settings with the lists always included', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), async ({ request }) => {
        const body = (await request.json()) as { name: string };
        bodies.push(body);
        website = { ...website, name: body.name };
        return HttpResponse.json(website);
      }),
    );
    const user = userEvent.setup();
    renderDetail(websitePath(WEBSITE_ID, WEBSITE_TABS.SETTINGS));

    const name = await screen.findByLabelText(/^name/i);
    await user.clear(name);
    await user.type(name, 'Example Shop');
    await user.click(screen.getByRole('button', { name: /save settings/i }));

    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).toMatchObject({
      name: 'Example Shop',
      crawl: { max_pages: 100, allowed_domains: [], include_patterns: [], exclude_patterns: [] },
    });
  });

  it('deletes the website after confirmation and returns to the list', async () => {
    let deleted = false;
    server.use(
      http.delete(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => {
        deleted = true;
        return HttpResponse.json({ message: 'Website deleted.' });
      }),
    );
    const user = userEvent.setup();
    renderDetail(websitePath(WEBSITE_ID, WEBSITE_TABS.SETTINGS));

    await user.click(await screen.findByRole('button', { name: /delete website/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /delete website/i }));

    expect(await screen.findByRole('heading', { name: 'Websites list' })).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it('leaves the detail screen when the website is deleted elsewhere', async () => {
    renderDetail(websitePath(WEBSITE_ID));
    await screen.findByRole('heading', { name: 'example.com', level: 1 });

    act(() => {
      realtimeEvents.emit({
        type: 'website.deleted',
        data: { website_id: WEBSITE_ID },
        id: 'evt-1',
        ts: '2026-12-21T10:00:00Z',
      });
    });

    expect(await screen.findByRole('heading', { name: 'Websites list' })).toBeInTheDocument();
  });

  it('ignores deletion events for other websites', async () => {
    renderDetail(websitePath(WEBSITE_ID));
    await screen.findByRole('heading', { name: 'example.com', level: 1 });

    act(() => {
      realtimeEvents.emit({
        type: 'website.deleted',
        data: { website_id: 'another-website' },
        id: 'evt-2',
        ts: '2026-12-21T10:00:00Z',
      });
    });

    expect(screen.getByRole('heading', { name: 'example.com', level: 1 })).toBeInTheDocument();
  });
});
