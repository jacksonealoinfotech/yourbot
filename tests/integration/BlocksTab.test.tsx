import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { BlocksTab } from '@/features/blocks/pages/BlocksTab';
import { registerBlockRealtimeHandlers } from '@/features/blocks/realtime/blocks.realtime';
import type { Block, BlockCreate } from '@/features/blocks/types/block.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { mockBlock } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;
const BLOCK_BY_ID = `${api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID))}/:id`;

let blocks: Block[];
let created: BlockCreate[];

function renderTab() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.BLOCKS} element={<BlocksTab />} />
      </Route>
    </Routes>,
    { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.BLOCKS)] },
  );
}

async function openManualDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /block visitor or ip/i }));
  const heading = await screen.findByText(/block a visitor or ip address/i, {
    selector: '.ant-modal-title',
  });
  const dialog = heading.closest<HTMLElement>('[role="dialog"]');
  if (!dialog) {
    throw new Error('No dialog');
  }
  return dialog;
}

async function chooseIpType(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  await user.click(within(dialog).getByRole('combobox', { name: 'Block by' }));
  await user.click(await screen.findByTitle('IP address'));
}

beforeEach(() => {
  blocks = [
    mockBlock(),
    mockBlock({
      id: 'block-2',
      block_type: 'ip',
      value: '203.0.113.7',
      reason: null,
      created_at: '2026-12-22T08:00:00Z',
    }),
  ];
  created = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(mockWebsite())),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), () => HttpResponse.json(blocks)),
    http.post(api(API_ENDPOINTS.BLOCKS.LIST(WEBSITE_ID)), async ({ request }) => {
      const body = (await request.json()) as BlockCreate;
      created.push(body);
      const block = mockBlock({
        id: 'block-new',
        block_type: body.block_type,
        value: body.value,
        reason: body.reason ?? null,
        created_at: '2026-12-22T12:00:00Z',
      });
      blocks = [...blocks, block];
      return HttpResponse.json(block, { status: HTTP_STATUS.CREATED });
    }),
  );
});

describe('BlocksTab', () => {
  it('lists blocks newest first', async () => {
    renderTab();

    await screen.findByText('203.0.113.7');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('IP address');
    expect(rows[1]).toHaveTextContent('visitor-abc');
    expect(rows[1]).toHaveTextContent('Spam');
  });

  it('checks the IP address before sending it', async () => {
    const user = userEvent.setup();
    renderTab();

    const dialog = await openManualDialog(user);
    await chooseIpType(user, dialog);
    await user.type(within(dialog).getByLabelText(/ip address/i), '300.1.2.3');
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    expect(
      await within(dialog).findByText(/enter a valid ipv4 or ipv6 address/i),
    ).toBeInTheDocument();
    expect(created).toEqual([]);

    await user.clear(within(dialog).getByLabelText(/ip address/i));
    await user.type(within(dialog).getByLabelText(/ip address/i), '2001:db8::1');
    // After a submit, antd's spinner can linger in jsdom ("loading Block").
    await user.click(within(dialog).getByRole('button', { name: /Block$/ }));

    await waitFor(() => {
      expect(created).toEqual([{ block_type: 'ip', value: '2001:db8::1', reason: null }]);
    });
    expect(await screen.findByText('2001:db8::1')).toBeInTheDocument();
  });

  it('shows the server’s refusal in the dialog', async () => {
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

    const dialog = await openManualDialog(user);
    await user.type(within(dialog).getByLabelText(/visitor id/i), 'visitor-abc');
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    expect(await within(dialog).findByText('This visitor is already blocked.')).toBeInTheDocument();
    expect(within(dialog).getByText(/req-test-123/)).toBeInTheDocument();
  });

  it('unblocks at once and restores the row if the server refuses', async () => {
    let release: () => void = () => undefined;
    server.use(
      http.delete(BLOCK_BY_ID, async () => {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return errorEnvelope(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'INTERNAL_ERROR', 'Try again.');
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Unblock 203.0.113.7' }));
    await waitFor(() => {
      expect(screen.queryByText('203.0.113.7')).not.toBeInTheDocument();
    });

    release();

    expect(await screen.findByText('203.0.113.7')).toBeInTheDocument();
  });

  it('applies block events from the socket', async () => {
    const { queryClient } = renderTab();
    const unregister = registerBlockRealtimeHandlers(queryClient);
    await screen.findByText('203.0.113.7');

    act(() => {
      realtimeEvents.emit({
        type: 'block.created',
        data: {
          website_id: WEBSITE_ID,
          block: mockBlock({ id: 'block-live', value: 'visitor-from-other-tab' }),
        },
        id: 'evt-1',
        ts: '2026-12-22T10:00:00Z',
      });
    });
    expect(await screen.findByText('visitor-from-other-tab')).toBeInTheDocument();

    act(() => {
      realtimeEvents.emit({
        type: 'block.deleted',
        data: { website_id: WEBSITE_ID, block: blocks[1] as Block },
        id: 'evt-2',
        ts: '2026-12-22T10:01:00Z',
      });
    });
    await waitFor(() => {
      expect(screen.queryByText('203.0.113.7')).not.toBeInTheDocument();
    });
    unregister();
  });
});
