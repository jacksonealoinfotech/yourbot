import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { PlaygroundTab } from '@/features/chat/pages/PlaygroundTab';
import type { ChatRequest } from '@/features/chat/types/chat.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import type { Website } from '@/features/websites/types/website.types';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { chatResponse, sseFrame, sseResponse } from '../mocks/sse';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;
const STREAM_URL = api(API_ENDPOINTS.CHAT.STREAM(WEBSITE_ID));

let website: Website;
let requests: ChatRequest[];

function renderTab() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.PLAYGROUND} element={<PlaygroundTab />} />
      </Route>
    </Routes>,
    { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.PLAYGROUND)] },
  );
}

/** A deferred step the stream waits on, so a test can look at the half-streamed answer. */
function gate() {
  let open: () => void = () => undefined;
  const wait = () =>
    new Promise<void>((resolve) => {
      open = resolve;
    });
  return {
    wait,
    release: () => {
      open();
    },
  };
}

beforeEach(() => {
  website = mockWebsite();
  requests = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(website)),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.CHAT.CONVERSATIONS(WEBSITE_ID)), () =>
      HttpResponse.json({
        items: [],
        meta: {
          page: 1,
          page_size: 20,
          total_items: 0,
          total_pages: 0,
          has_next: false,
          has_previous: false,
        },
      }),
    ),
  );
});

async function ask(user: ReturnType<typeof userEvent.setup>, question: string) {
  await user.type(await screen.findByLabelText('Your question'), question);
  await user.click(screen.getByRole('button', { name: /send/i }));
}

describe('PlaygroundTab', () => {
  it('shows streamed text live, then replaces it with the final (redacted) answer', async () => {
    const step = gate();
    server.use(
      http.post(STREAM_URL, async ({ request }) => {
        requests.push((await request.json()) as ChatRequest);
        return sseResponse(
          [
            sseFrame('meta', { conversation_id: 'conv-1', website_id: WEBSITE_ID }) +
              sseFrame('delta', { text: 'Call us on ' }) +
              sseFrame('delta', { text: '555-0100' }),
            sseFrame(
              'final',
              chatResponse({
                answer: 'Call us on [phone removed].',
                actions: [
                  { type: 'call', label: 'Call sales', value: '+15550100', url: 'tel:+15550100' },
                  { type: 'link', label: 'Evil', value: 'x', url: 'javascript:alert(1)' },
                  {
                    type: 'link',
                    label: 'Pricing page',
                    value: 'pricing',
                    url: 'https://example.com/pricing',
                  },
                ],
                sources: [
                  { title: 'Contact us', url: 'https://example.com/contact', relevance: 0.9 },
                ],
                suggested_questions: ['Do you ship abroad?'],
                metadata: {
                  model: 'qwen3',
                  response_time_ms: 1500,
                  cached: true,
                  found_in_website: true,
                },
              }),
            ) + sseFrame('done', {}),
          ],
          step.wait,
        );
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await ask(user, 'What is your phone number?');

    const conversation = await screen.findByRole('list', { name: 'Conversation' });
    expect(await within(conversation).findByText('Call us on 555-0100')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /stop/i })).toBeInTheDocument();
    expect(requests).toEqual([{ message: 'What is your phone number?', conversation_id: null }]);

    step.release();

    expect(
      await within(conversation).findByText('Call us on [phone removed].'),
    ).toBeInTheDocument();
    expect(within(conversation).queryByText(/555-0100/)).not.toBeInTheDocument();
    expect(within(conversation).getByRole('link', { name: /call sales/i })).toHaveAttribute(
      'href',
      'tel:+15550100',
    );
    const pricing = within(conversation).getByRole('link', { name: /pricing page/i });
    expect(pricing).toHaveAttribute('href', 'https://example.com/pricing');
    expect(pricing).toHaveAttribute('rel', 'noopener noreferrer');
    // An action with an unsafe scheme is never rendered.
    expect(within(conversation).queryByText('Evil')).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
    expect(within(conversation).getByRole('link', { name: /contact us/i })).toHaveAttribute(
      'href',
      'https://example.com/contact',
    );
    expect(within(conversation).getByText('Found on your website')).toBeInTheDocument();
    expect(within(conversation).getByText('Cached answer')).toBeInTheDocument();
    expect(screen.getByText('Answer received.')).toBeInTheDocument();
  });

  it('renders bot text as plain text, never as HTML', async () => {
    server.use(
      http.post(STREAM_URL, () =>
        sseResponse([
          sseFrame('final', chatResponse({ answer: '<img src=x onerror="alert(1)"><b>bold</b>' })) +
            sseFrame('done', {}),
        ]),
      ),
    );
    const user = userEvent.setup();
    renderTab();

    await ask(user, 'hi');

    expect(
      await screen.findByText('<img src=x onerror="alert(1)"><b>bold</b>'),
    ).toBeInTheDocument();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  it('sends a suggested question in the same conversation', async () => {
    server.use(
      http.post(STREAM_URL, async ({ request }) => {
        requests.push((await request.json()) as ChatRequest);
        return sseResponse([
          sseFrame(
            'final',
            chatResponse({
              conversation_id: 'conv-9',
              answer: requests.length === 1 ? 'First answer.' : 'Second answer.',
              suggested_questions: ['Do you ship abroad?'],
            }),
          ) + sseFrame('done', {}),
        ]);
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await ask(user, 'First question');
    await screen.findByText('First answer.');
    const [suggestion] = screen.getAllByRole('button', { name: 'Do you ship abroad?' });
    if (!suggestion) {
      throw new Error('No suggested question');
    }
    await user.click(suggestion);

    expect(await screen.findByText('Second answer.')).toBeInTheDocument();
    expect(requests[1]).toEqual({ message: 'Do you ship abroad?', conversation_id: 'conv-9' });
  });

  it('shows an error event from the stream', async () => {
    server.use(
      http.post(STREAM_URL, () =>
        sseResponse([
          sseFrame('error', { code: 'LLM_UNAVAILABLE', message: 'The AI model is unavailable.' }) +
            sseFrame('done', {}),
        ]),
      ),
    );
    const user = userEvent.setup();
    renderTab();

    await ask(user, 'hi');

    expect(await screen.findByText('The AI model is unavailable.')).toBeInTheDocument();
    expect(screen.getByText('The answer failed.')).toBeInTheDocument();
  });

  it('shows a request error with its message and request ID', async () => {
    server.use(
      http.post(STREAM_URL, () =>
        errorEnvelope(
          HTTP_STATUS.UNPROCESSABLE_ENTITY,
          'VALIDATION_ERROR',
          'The question is too long.',
        ),
      ),
    );
    const user = userEvent.setup();
    renderTab();

    await ask(user, 'hi');

    expect(await screen.findByText('The question is too long.')).toBeInTheDocument();
    expect(screen.getByText(/req-test-123/)).toBeInTheDocument();
  });

  it('stops a streaming answer', async () => {
    const step = gate();
    server.use(
      http.post(STREAM_URL, () =>
        sseResponse(
          [sseFrame('delta', { text: 'Partial answer' }), sseFrame('delta', { text: ' more' })],
          step.wait,
        ),
      ),
    );
    const user = userEvent.setup();
    renderTab();

    await ask(user, 'hi');
    await screen.findByText('Partial answer');
    await user.click(screen.getByRole('button', { name: /stop/i }));

    expect(await screen.findByText('Stopped.')).toBeInTheDocument();
    step.release();
    expect(screen.getByRole('button', { name: /send/i })).toBeInTheDocument();
  });

  it('explains why it cannot answer before indexing finishes', async () => {
    website = mockWebsite({ status: 'indexing' });
    renderTab();

    expect(await screen.findByText(/answers once indexing finishes/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Your question')).toBeDisabled();
  });

  it('does not answer for a suspended website', async () => {
    website = mockWebsite({ is_suspended: true, suspended_reason: 'abuse' });
    renderTab();

    expect(await screen.findByText(/chatbot does not answer/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Your question')).toBeDisabled();
  });
});
