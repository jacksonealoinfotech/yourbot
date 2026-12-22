import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { REDACTED_WARNING } from '@/features/chat/components/ExplainResult';
import { PlaygroundTab } from '@/features/chat/pages/PlaygroundTab';
import type { ChatTestRequest } from '@/features/chat/types/chat.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';

import { mockChatTest } from '../mocks/data-sources.fixtures';
import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;
const TEST_URL = api(API_ENDPOINTS.CHAT.TEST(WEBSITE_ID));

let requests: ChatTestRequest[];
let streamCalls: number;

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

async function explain(user: ReturnType<typeof userEvent.setup>, question: string) {
  await user.click(await screen.findByRole('switch', { name: /explain answer/i }));
  await user.type(screen.getByRole('textbox', { name: /your question/i }), question);
  await user.click(screen.getByRole('button', { name: /^explain$/i }));
}

beforeEach(() => {
  requests = [];
  streamCalls = 0;
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(mockWebsite())),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.post(api(API_ENDPOINTS.CHAT.STREAM(WEBSITE_ID)), () => {
      streamCalls += 1;
      return HttpResponse.text('', { status: 500 });
    }),
    http.post(TEST_URL, async ({ request }) => {
      requests.push((await request.json()) as ChatTestRequest);
      return HttpResponse.json(mockChatTest());
    }),
  );
});

describe('Playground explain mode', () => {
  it('sends only the message and shows how the answer was built', async () => {
    const user = userEvent.setup();
    renderTab();
    await explain(user, 'Do you ship to Canada?');

    expect(await screen.findByRole('region', { name: 'What happened' })).toBeInTheDocument();
    expect(requests).toEqual([{ message: 'Do you ship to Canada?' }]);
    expect(streamCalls).toBe(0);

    // The walkthrough comes first, then the answer.
    const happened = screen.getByRole('region', { name: 'What happened' });
    expect(
      within(happened)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Found 3 passages.', 'Sent 2 to the AI.', 'The AI cited P1.']);
    const answer = screen.getByRole('region', { name: 'Answer a visitor would get' });
    expect(within(answer).getByText('Yes, we ship to Canada within 5 days.')).toBeInTheDocument();
    expect(
      happened.compareDocumentPosition(answer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(REDACTED_WARNING)).not.toBeInTheDocument();
  });

  it('shows a clear wait while the explanation is built', async () => {
    const user = userEvent.setup();
    let release: () => void = () => undefined;
    server.use(
      http.post(TEST_URL, async () => {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return HttpResponse.json(mockChatTest());
      }),
    );
    renderTab();
    await explain(user, 'Slow?');

    expect(await screen.findByText(/usually takes 10 to 30 seconds/i)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /explain answer/i })).toBeDisabled();
    release();
    expect(await screen.findByRole('region', { name: 'What happened' })).toBeInTheDocument();
  });

  it('lists the passages with refs, scores, badges and safe links', async () => {
    const user = userEvent.setup();
    renderTab();
    await explain(user, 'Do you ship to Canada?');

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);

    const [page, record, weak] = rows as [HTMLElement, HTMLElement, HTMLElement];
    expect(within(page).getByText('P1')).toBeInTheDocument();
    expect(within(page).getByRole('link', { name: 'Shipping policy' })).toHaveAttribute(
      'href',
      'https://example.com/shipping',
    );
    expect(within(page).getByText('0.82')).toBeInTheDocument();
    expect(within(page).getByText('Sent to AI')).toBeInTheDocument();
    expect(within(page).getByText('Cited')).toBeInTheDocument();

    // A database record has no URL and gets none.
    expect(within(record).getByText('D1')).toBeInTheDocument();
    expect(within(record).getByText('Database record')).toBeInTheDocument();
    expect(within(record).queryByRole('link')).not.toBeInTheDocument();
    expect(within(record).queryByText('Cited')).not.toBeInTheDocument();

    // Below the minimum score: greyed out, and a javascript: URL is never a link.
    expect(within(weak).getByText('—')).toBeInTheDocument();
    expect(within(weak).getByText('Below minimum')).toBeInTheDocument();
    expect(within(weak).getByText('Not used')).toBeInTheDocument();
    expect(within(weak).queryByRole('link')).not.toBeInTheDocument();
    expect(weak.className).toMatch(/opacity/);
    expect(screen.getByRole('columnheader', { name: /score \(min 0\.50\)/i })).toBeInTheDocument();

    // Excerpts and the raw output are collapsible plain text.
    expect(
      within(page).getByText('We ship to Canada and the US.').closest('details'),
    ).not.toBeNull();
    const raw = screen.getByText('{"answer": "<b>Yes</b>", "refs": ["P1"]}');
    expect(raw.tagName).toBe('PRE');
    expect(document.querySelector('pre b')).toBeNull();
    expect(screen.getByText(/total: 1\.8 s/i)).toBeInTheDocument();
  });

  it('warns when the model mentioned a contact that is not on the website', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(TEST_URL, () =>
        HttpResponse.json(
          mockChatTest({
            model: { ...mockChatTest().model, redacted: true },
            checks: [
              {
                name: 'API keys',
                status: 'warning',
                message: 'No active key.',
                hint: 'Create one.',
              },
            ],
          }),
        ),
      ),
    );
    renderTab();
    await explain(user, 'Call you?');

    expect(await screen.findByText(REDACTED_WARNING)).toBeInTheDocument();
    // Checks that are not ok come first, as warnings.
    const problems = screen.getByRole('list', { name: 'Problems found' });
    expect(within(problems).getByText(/no active key/i)).toBeInTheDocument();
    expect(within(problems).getByRole('link', { name: 'Open API keys' })).toBeInTheDocument();
  });

  it('names the part that failed on a 502', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(TEST_URL, () =>
        errorEnvelope(
          502,
          'EXTERNAL_SERVICE_ERROR',
          'Embedding model: Could not embed the question (TimeoutError).',
        ),
      ),
    );
    renderTab();
    await explain(user, 'Hello?');

    expect(await screen.findByText("Part of the chatbot didn't respond")).toBeInTheDocument();
    expect(
      screen.getByText('Embedding model: Could not embed the question (TimeoutError).'),
    ).toBeInTheDocument();
  });

  it('says when the question is too long or too many were asked', async () => {
    const user = userEvent.setup();
    let call = 0;
    server.use(
      http.post(TEST_URL, () => {
        call += 1;
        return call === 1
          ? errorEnvelope(
              HTTP_STATUS.UNPROCESSABLE_ENTITY,
              'VALIDATION_ERROR',
              'Message must be 1-1000 characters.',
            )
          : errorEnvelope(
              HTTP_STATUS.TOO_MANY_REQUESTS,
              'RATE_LIMIT_EXCEEDED',
              'Too many test questions.',
            );
      }),
    );
    renderTab();
    await explain(user, 'A very long question');

    expect(await screen.findByText('That question is too long')).toBeInTheDocument();
    expect(screen.getByText(/message must be 1-1000 characters/i)).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: /your question/i }), 'Again');
    await user.click(screen.getByRole('button', { name: /^explain$/i }));
    expect(await screen.findByText('Too many test questions.')).toBeInTheDocument();
    expect(screen.getByText('Try again in a minute.')).toBeInTheDocument();
  });
});
