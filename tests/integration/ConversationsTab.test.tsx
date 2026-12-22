import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { ConversationsTab } from '@/features/chat/pages/ConversationsTab';
import { registerConversationRealtimeHandlers } from '@/features/chat/realtime/conversations.realtime';
import type { Conversation, ConversationMessage } from '@/features/chat/types/chat.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { baseUrl } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;

function mockConversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: 'conv-1',
    website_id: WEBSITE_ID,
    channel: 'widget',
    visitor_id: 'visitor-abc',
    title: 'Shipping question',
    message_count: 2,
    last_message_at: '2026-12-21T10:00:00Z',
    created_at: '2026-12-21T09:58:00Z',
    updated_at: '2026-12-21T10:00:00Z',
    ...overrides,
  };
}

function mockMessage(overrides: Partial<ConversationMessage> = {}): ConversationMessage {
  return {
    id: 'm1',
    conversation_id: 'conv-1',
    sequence: 1,
    role: 'user',
    content: 'Do you ship abroad?',
    actions: [],
    sources: [],
    suggested_questions: [],
    model: null,
    response_time_ms: null,
    created_at: '2026-12-21T09:58:00Z',
    ...overrides,
  };
}

function page<T>(items: T[]) {
  return {
    items,
    meta: {
      page: 1,
      page_size: 20,
      total_items: items.length,
      total_pages: 1,
      has_next: false,
      has_previous: false,
    },
  };
}

/** antd Segmented hides its radio inputs; users click the option's label. */
function segment(name: string): HTMLElement {
  const label = screen.getByRole('radio', { name }).closest('label');
  if (!label) {
    throw new Error(`No segment ${name}`);
  }
  return label;
}

let conversations: Conversation[];
let messages: ConversationMessage[];
let channels: (string | null)[];

function renderTab(search = '') {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.CONVERSATIONS} element={<ConversationsTab />} />
      </Route>
    </Routes>,
    { initialEntries: [`${websitePath(WEBSITE_ID, WEBSITE_TABS.CONVERSATIONS)}${search}`] },
  );
}

beforeEach(() => {
  conversations = [mockConversation()];
  messages = [
    mockMessage(),
    mockMessage({
      id: 'm2',
      sequence: 2,
      role: 'assistant',
      content: 'Yes, we ship to 40 countries.',
      actions: [
        { type: 'email', label: 'Email us', value: 'hi@example.com', url: 'mailto:hi@example.com' },
        { type: 'link', label: 'Bad link', value: 'x', url: 'data:text/html,hi' },
      ],
      sources: [{ title: 'Shipping', url: 'https://example.com/shipping', relevance: 0.8 }],
      model: 'qwen3',
      response_time_ms: 900,
      created_at: '2026-12-21T10:00:00Z',
    }),
  ];
  channels = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(mockWebsite())),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.CHAT.CONVERSATIONS(WEBSITE_ID)), ({ request }) => {
      const channel = new URL(request.url).searchParams.get('channel');
      channels.push(channel);
      return HttpResponse.json(
        page(conversations.filter((item) => !channel || item.channel === channel)),
      );
    }),
    http.get(`${api(API_ENDPOINTS.CHAT.CONVERSATIONS(WEBSITE_ID))}/:id`, ({ params }) => {
      const found = conversations.find((item) => item.id === params.id);
      return found ? HttpResponse.json(found) : new HttpResponse(null, { status: 404 });
    }),
    http.get(`${api(API_ENDPOINTS.CHAT.CONVERSATIONS(WEBSITE_ID))}/:id/messages`, () =>
      HttpResponse.json(page(messages)),
    ),
    http.delete(`${api(API_ENDPOINTS.CHAT.CONVERSATIONS(WEBSITE_ID))}/:id`, ({ params }) => {
      conversations = conversations.filter((item) => item.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

describe('ConversationsTab', () => {
  it('lists visitor chats by default and filters by channel', async () => {
    conversations.push(
      mockConversation({ id: 'conv-2', channel: 'playground', visitor_id: null, title: 'My test' }),
    );
    const user = userEvent.setup();
    renderTab();

    expect(await screen.findByText('Shipping question')).toBeInTheDocument();
    expect(screen.getByText('visitor-abc')).toBeInTheDocument();
    expect(screen.queryByText('My test')).not.toBeInTheDocument();
    expect(channels[0]).toBe('widget');

    await user.click(segment('Playground'));
    expect(await screen.findByText('My test')).toBeInTheDocument();
    expect(screen.getByText('You (playground)')).toBeInTheDocument();
    expect(channels.at(-1)).toBe('playground');

    await user.click(segment('All'));
    await waitFor(() => {
      expect(channels.at(-1)).toBeNull();
    });
    expect(await screen.findByText('Shipping question')).toBeInTheDocument();
  });

  it('opens a thread oldest first, with safe actions and sources', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Shipping question' }));

    const thread = await screen.findByRole('list', { name: /messages, oldest first/i });
    const items = within(thread).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Do you ship abroad?');
    expect(items[1]).toHaveTextContent('Yes, we ship to 40 countries.');
    expect(within(thread).getByRole('link', { name: /email us/i })).toHaveAttribute(
      'href',
      'mailto:hi@example.com',
    );
    expect(within(thread).queryByText('Bad link')).not.toBeInTheDocument();
    expect(within(thread).getByRole('link', { name: /shipping/i })).toHaveAttribute(
      'href',
      'https://example.com/shipping',
    );
  });

  it('deletes a conversation from the list', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Delete Shipping question' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('No conversations yet')).toBeInTheDocument();
  });

  it('updates the list and refetches an open thread on realtime events', async () => {
    const { queryClient } = renderTab('?conversation=conv-1');
    const unregister = registerConversationRealtimeHandlers(queryClient);
    await screen.findByText('Yes, we ship to 40 countries.');

    messages.push(mockMessage({ id: 'm3', sequence: 3, content: 'How long does it take?' }));
    act(() => {
      realtimeEvents.emit({
        type: 'conversation.updated',
        data: {
          website_id: WEBSITE_ID,
          conversation: mockConversation({ message_count: 3, title: 'Shipping times' }),
        },
        id: 'evt-1',
        ts: '2026-12-21T10:01:00Z',
      });
    });

    expect(await screen.findByText('How long does it take?')).toBeInTheDocument();
    expect((await screen.findAllByText('Shipping times')).length).toBeGreaterThan(0);

    conversations.push(mockConversation({ id: 'conv-3', title: 'Opening hours' }));
    act(() => {
      realtimeEvents.emit({
        type: 'conversation.created',
        data: { website_id: WEBSITE_ID, conversation: mockConversation({ id: 'conv-3' }) },
        id: 'evt-2',
        ts: '2026-12-21T10:02:00Z',
      });
    });

    expect(await screen.findByText('Opening hours')).toBeInTheDocument();
    unregister();
  });
});
