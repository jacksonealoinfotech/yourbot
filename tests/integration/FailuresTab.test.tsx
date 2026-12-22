import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import type { BlockCreate } from '@/features/blocks/types/block.types';
import { FailuresTab } from '@/features/failures/pages/FailuresTab';
import { registerFailureRealtimeHandlers } from '@/features/failures/realtime/failures.realtime';
import type { FailureEvent } from '@/features/failures/types/failure.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { baseUrl } from '../mocks/handlers';
import {
  mockBlock,
  mockFailure,
  mockFailureSummary,
  paged,
  RATE_LIMIT_VISITOR,
} from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

let failures: FailureEvent[];
let listQueries: URLSearchParams[];
let summaryQueries: URLSearchParams[];
let created: BlockCreate[];

function renderTab() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.FAILURES} element={<FailuresTab />} />
      </Route>
    </Routes>,
    { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.FAILURES)] },
  );
}

function segment(group: string, name: string): HTMLElement {
  const container = screen.getByRole('radiogroup', { name: group });
  const label = within(container).getByRole('radio', { name }).closest('label');
  if (!label) {
    throw new Error(`No segment ${name}`);
  }
  return label;
}

beforeEach(() => {
  const rateLimited = mockFailure({
    id: 'failure-2',
    created_at: '2026-12-21T11:00:00Z',
    http_status: 429,
    origin: 'https://example.com',
    visitor_id: 'visitor-flood',
    ip_address: '198.51.100.20',
    failure: {
      reason: RATE_LIMIT_VISITOR.reason,
      title: RATE_LIMIT_VISITOR.title,
      description: RATE_LIMIT_VISITOR.description,
      hint: RATE_LIMIT_VISITOR.hint,
      responsibility: 'visitor',
    },
  });
  failures = [rateLimited, mockFailure()];
  listQueries = [];
  summaryQueries = [];
  created = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(mockWebsite())),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.FAILURES.SUMMARY(WEBSITE_ID)), ({ request }) => {
      summaryQueries.push(new URL(request.url).searchParams);
      return HttpResponse.json(mockFailureSummary());
    }),
    http.get(api(API_ENDPOINTS.FAILURES.LIST(WEBSITE_ID)), ({ request }) => {
      const params = new URL(request.url).searchParams;
      listQueries.push(params);
      const reason = params.get('reason');
      return HttpResponse.json(
        paged(failures.filter((item) => !reason || item.failure.reason === reason)),
      );
    }),
    http.get(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), () => HttpResponse.json([])),
    http.post(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), async ({ request }) => {
      const body = (await request.json()) as BlockCreate;
      created.push(body);
      return HttpResponse.json(mockBlock({ block_type: body.block_type, value: body.value }), {
        status: HTTP_STATUS.CREATED,
      });
    }),
  );
});

describe('FailuresTab', () => {
  it('shows the failure rate and puts reasons the owner can fix first', async () => {
    renderTab();

    expect(await screen.findByText('10%')).toBeInTheDocument();
    const cards = within(screen.getByRole('list', { name: 'Failure reasons' })).getAllByRole(
      'button',
    );
    // Owner-fixable first, even though it has fewer failures.
    expect(cards[0]).toHaveTextContent('Origin not allowed');
    expect(cards[0]).toHaveTextContent('You can fix this');
    expect(cards[0]).toHaveTextContent(/add the domain/i);
    expect(cards[1]).toHaveTextContent('Visitor rate limit');
    expect(cards[1]).toHaveTextContent('Caused by a visitor');
  });

  it('filters the table by clicking a reason card, and clears the filter', async () => {
    const user = userEvent.setup();
    renderTab();

    await screen.findByText('https://example.com');
    const card = screen.getByRole('button', { name: /origin not allowed/i, pressed: false });
    await user.click(card);

    await waitFor(() => {
      expect(listQueries.at(-1)?.get('reason')).toBe('ORIGIN_NOT_ALLOWED');
    });
    expect(
      await screen.findByRole('button', { name: /origin not allowed/i, pressed: true }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('https://example.com')).not.toBeInTheDocument();
    });
    expect(screen.getByText('https://copycat.example')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filter: origin not allowed/i }));
    await waitFor(() => {
      expect(listQueries.at(-1)?.get('reason')).toBeNull();
    });
  });

  it('sends the channel and period filters to both requests', async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText('10%');

    await user.click(segment('Show calls from', 'Visitors'));
    await user.click(segment('Period', '7 days'));

    await waitFor(() => {
      expect(summaryQueries.at(-1)?.get('channel')).toBe('widget');
      expect(summaryQueries.at(-1)?.get('days')).toBe('7');
      expect(listQueries.at(-1)?.get('channel')).toBe('widget');
      expect(listQueries.at(-1)?.get('days')).toBe('7');
    });
  });

  it('shows a new failure from the socket at the top of the open table', async () => {
    const { queryClient } = renderTab();
    const unregister = registerFailureRealtimeHandlers(queryClient);
    await screen.findByText('https://copycat.example');

    act(() => {
      realtimeEvents.emit({
        type: 'failure.recorded',
        data: {
          website_id: WEBSITE_ID,
          failure: mockFailure({ id: 'failure-live', origin: 'https://brand-new.example' }),
        },
        id: 'evt-1',
        ts: '2026-12-22T10:00:00Z',
      });
    });

    expect(await screen.findByText('https://brand-new.example')).toBeInTheDocument();
    unregister();
  });

  it('blocks the IP of a failed call', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Block visitor-flood' }));
    const heading = await screen.findByText(/block this visitor/i, {
      selector: '.ant-modal-title',
    });
    const dialog = heading.closest<HTMLElement>('[role="dialog"]');
    if (!dialog) {
      throw new Error('No dialog');
    }
    await user.click(within(dialog).getByRole('radio', { name: /198\.51\.100\.20/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    await waitFor(() => {
      expect(created).toEqual([{ block_type: 'ip', value: '198.51.100.20', reason: null }]);
    });
  });

  it('renders origins as text, never as links', async () => {
    renderTab();
    const origin = await screen.findByText('https://copycat.example');
    expect(origin.closest('a')).toBeNull();
  });
});
