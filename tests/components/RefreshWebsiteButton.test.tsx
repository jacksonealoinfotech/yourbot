import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { RefreshWebsiteButton } from '@/features/websites/components/RefreshWebsiteButton';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockJob, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const refreshUrl = `${baseUrl}${API_ENDPOINTS.WEBSITES.REFRESH(WEBSITE_ID)}`;

async function openAndConfirm(user: ReturnType<typeof userEvent.setup>, fullReindex = false) {
  await user.click(screen.getByRole('button', { name: /^refresh$/i }));
  expect(await screen.findByRole('dialog', { name: /refresh website/i })).toBeInTheDocument();
  if (fullReindex) {
    await user.click(screen.getByRole('checkbox', { name: /full re-index/i }));
  }
  await user.click(screen.getByRole('button', { name: /refresh now/i }));
}

describe('RefreshWebsiteButton', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends full_reindex and reports a started job (202)', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(refreshUrl, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(mockJob({ job_type: 'reindex' }), {
          status: HTTP_STATUS.ACCEPTED,
        });
      }),
    );
    const onRefreshed = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <RefreshWebsiteButton websiteId={WEBSITE_ID} isIndexing={false} onRefreshed={onRefreshed} />,
    );

    await openAndConfirm(user, true);

    await waitFor(() => {
      expect(onRefreshed).toHaveBeenCalledWith(expect.objectContaining({ started: true }));
    });
    expect(bodies).toEqual([{ full_reindex: true }]);
  });

  it('treats 200 as the job that is already running', async () => {
    server.use(
      http.post(refreshUrl, () =>
        HttpResponse.json(mockJob({ status: 'CRAWLING' }), { status: HTTP_STATUS.OK }),
      ),
    );
    const onRefreshed = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <RefreshWebsiteButton websiteId={WEBSITE_ID} isIndexing={false} onRefreshed={onRefreshed} />,
    );

    await openAndConfirm(user);

    await waitFor(() => {
      expect(onRefreshed).toHaveBeenCalledWith(expect.objectContaining({ started: false }));
    });
  });

  it('counts down the cooldown from details.retry_after_seconds, then enables again', async () => {
    server.use(
      http.post(refreshUrl, () =>
        errorEnvelope(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'QUOTA_EXCEEDED',
          'You can refresh this website again in 3 seconds.',
          { retry_after_seconds: 3 },
        ),
      ),
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    renderWithProviders(<RefreshWebsiteButton websiteId={WEBSITE_ID} isIndexing={false} />);

    await openAndConfirm(user);

    const button = await screen.findByRole('button', { name: /refresh in 0:0[23]/i });
    expect(button).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3500);
    });

    expect(screen.getByRole('button', { name: /^refresh$/i })).toBeEnabled();
  });

  it('is disabled while a job is running', () => {
    renderWithProviders(<RefreshWebsiteButton websiteId={WEBSITE_ID} isIndexing />);

    expect(screen.getByRole('button', { name: /indexing/i })).toBeDisabled();
  });
});
