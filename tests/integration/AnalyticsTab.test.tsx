import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { AnalyticsTab } from '@/features/analytics/pages/AnalyticsTab';
import type { VisitorStats } from '@/features/analytics/types/analytics.types';
import type { Block, BlockCreate } from '@/features/blocks/types/block.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { mockBlock, mockUsage, mockVisitor, paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let visitors: VisitorStats[];
let blocks: Block[];
let summaryDays: string[];
let created: BlockCreate[];

function renderTab() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.ANALYTICS} element={<AnalyticsTab />} />
      </Route>
    </Routes>,
    { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.ANALYTICS)] },
  );
}

/** antd gives every modal the same label id in tests, so dialogs are found by their title. */
async function findDialog(title: RegExp): Promise<HTMLElement> {
  const heading = await screen.findByText(title, { selector: '.ant-modal-title' });
  const dialog = heading.closest<HTMLElement>('[role="dialog"]');
  if (!dialog) {
    throw new Error(`No dialog titled ${String(title)}`);
  }
  return dialog;
}

function kpi(label: string): string | null | undefined {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent;
}

beforeEach(() => {
  visitors = [
    mockVisitor(),
    mockVisitor({
      visitor_key: 'ip:192.0.2.9',
      visitor_id: null,
      ip_addresses: ['192.0.2.9'],
      requests: 5,
    }),
  ];
  blocks = [];
  summaryDays = [];
  created = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(mockWebsite())),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.ANALYTICS.SUMMARY(WEBSITE_ID)), ({ request }) => {
      const days = new URL(request.url).searchParams.get('days') ?? '';
      summaryDays.push(days);
      return HttpResponse.json(
        days === '7' ? mockUsage({ days: 7, total_requests: 77 }) : mockUsage(),
      );
    }),
    http.get(api(API_ENDPOINTS.ANALYTICS.VISITORS(WEBSITE_ID)), () =>
      HttpResponse.json(paged(visitors)),
    ),
    http.get(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), () => HttpResponse.json(blocks)),
    http.post(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), async ({ request }) => {
      const body = (await request.json()) as BlockCreate;
      created.push(body);
      const block = mockBlock({
        id: `block-${created.length}`,
        block_type: body.block_type,
        value: body.value,
        reason: body.reason ?? null,
      });
      blocks = [...blocks, block];
      visitors = visitors.map((visitor) =>
        visitor.visitor_id === body.value || visitor.ip_addresses.includes(body.value)
          ? { ...visitor, is_blocked: true }
          : visitor,
      );
      return HttpResponse.json(block, { status: HTTP_STATUS.CREATED });
    }),
  );
});

describe('AnalyticsTab', () => {
  it('shows the usage numbers in the user locale and switches period', async () => {
    const user = userEvent.setup();
    renderTab();

    await screen.findByText('Total requests', { selector: 'dt' });
    expect(kpi('Total requests')).toBe('1,234');
    expect(kpi('Unique visitors')).toBe('321');
    expect(kpi('Cache hits')).toBe('400');
    expect(kpi('Average response time')).toBe('1.4 s');
    expect(screen.getByText('81% of requests')).toBeInTheDocument();
    expect(summaryDays).toEqual(['30']);

    await user.click(screen.getByText('7 days'));

    await waitFor(() => {
      expect(kpi('Total requests')).toBe('77');
    });
    expect(summaryDays.at(-1)).toBe('7');
  });

  it('offers the daily chart as a table, with the missing days filled in', async () => {
    const user = userEvent.setup();
    renderTab();

    const chartCard = (
      await screen.findByText(/daily requests \(last 30 days/i)
    ).closest<HTMLElement>('.ant-card');
    if (!chartCard) {
      throw new Error('No chart card');
    }
    await user.click(within(chartCard).getByText('Table'));

    const table = within(chartCard).getByRole('table', {
      name: /daily requests and unique visitors/i,
    });
    const rows = within(table).getAllByRole('row');
    // Header plus one row per day of the period (30, or 31 across the rolling window).
    expect(rows.length).toBeGreaterThanOrEqual(31);
    expect(rows[1]).toHaveTextContent('12');
    expect(within(table).getByText('97')).toBeInTheDocument();
  });

  it('blocks a visitor from the top visitors table', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Block visitor-abc' }));
    const dialog = await findDialog(/block this visitor/i);
    // The visitor ID is the default; one of its IPs can be picked instead.
    expect(within(dialog).getByRole('radio', { name: /visitor id visitor-abc/i })).toBeChecked();
    await user.click(within(dialog).getByRole('radio', { name: /ip address 198\.51\.100\.4/i }));
    await user.type(within(dialog).getByLabelText(/reason/i), 'Scraping');
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    await waitFor(() => {
      expect(created).toEqual([{ block_type: 'ip', value: '198.51.100.4', reason: 'Scraping' }]);
    });
    expect(await screen.findByText('Blocked', { selector: '.ant-tag' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Unblock visitor-abc' })).toBeInTheDocument();
  });

  it('keeps the dialog open with the reason when the visitor is already blocked', async () => {
    server.use(
      http.post(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), () =>
        errorEnvelope(
          HTTP_STATUS.CONFLICT,
          'RESOURCE_CONFLICT',
          'This visitor is already blocked.',
        ),
      ),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Block visitor-abc' }));
    const dialog = await findDialog(/block this visitor/i);
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    expect(await within(dialog).findByText('This visitor is already blocked.')).toBeInTheDocument();
    // The optimistic "Blocked" flag was rolled back.
    expect(screen.queryByText('Blocked', { selector: '.ant-tag' })).not.toBeInTheDocument();
  });

  it('unblocks a blocked visitor from the table', async () => {
    visitors = [mockVisitor({ is_blocked: true })];
    blocks = [mockBlock()];
    let deleted: string | undefined;
    server.use(
      http.delete(`${api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID))}/:id`, ({ params }) => {
        deleted = String(params.id);
        blocks = [];
        visitors = [mockVisitor()];
        return HttpResponse.json({ message: 'Unblocked.' });
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Unblock visitor-abc' }));

    expect(await screen.findByRole('button', { name: 'Block visitor-abc' })).toBeInTheDocument();
    expect(deleted).toBe('block-1');
  });
});
