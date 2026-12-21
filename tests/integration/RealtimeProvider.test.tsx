import { act, render } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

import { RealtimeProvider } from '@/app/providers/RealtimeProvider';
import { registerSessionExpiredHandler, type SessionEndReason } from '@/lib/axios';
import { queryClient } from '@/lib/query-client';
import { tokenService } from '@/services/token.service';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';

import { createSocketRecorder } from '../mocks/fake-socket';
import { mockTokens, mockUser } from '../mocks/handlers';

async function settle() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('RealtimeProvider', () => {
  let recorder: ReturnType<typeof createSocketRecorder>;
  let onSessionEnded: Mock<(reason: SessionEndReason) => void>;
  let unregisterSession: () => void;

  beforeEach(() => {
    recorder = createSocketRecorder();
    onSessionEnded = vi.fn((_reason: SessionEndReason) => {
      useAuthStore.getState().clearSession();
    });
    unregisterSession = registerSessionExpiredHandler(onSessionEnded);
    act(() => {
      useAuthStore.getState().setSession({
        user: mockUser(),
        tokens: mockTokens({ access_token: 'access-A', refresh_token: 'refresh-A' }),
      });
    });
  });

  afterEach(() => {
    unregisterSession();
    act(() => {
      useAuthStore.getState().clearSession();
    });
    vi.restoreAllMocks();
  });

  async function renderConnected() {
    const view = render(
      <RealtimeProvider createSocket={recorder.createSocket}>
        <p>app</p>
      </RealtimeProvider>,
    );
    const socket = recorder.latest();
    act(() => {
      socket.open();
    });
    await settle();
    act(() => {
      socket.ready();
    });
    return { view, socket };
  }

  it('opens one socket for the signed-in session and authenticates with the access token', async () => {
    const { socket } = await renderConnected();

    expect(recorder.sockets).toHaveLength(1);
    expect(socket.url).toMatch(/^ws:\/\/.+\/api\/v1\/ws\/user$/);
    expect(socket.url).not.toContain('access-A');
    expect(socket.sent).toEqual([{ type: 'auth', token: 'access-A' }]);
    expect(useRealtimeStore.getState().status).toBe('connected');
  });

  it('sends every refreshed token on the open socket', async () => {
    const { socket } = await renderConnected();

    act(() => {
      tokenService.setTokens(mockTokens({ access_token: 'access-B' }));
    });

    expect(socket.sent.at(-1)).toEqual({ type: 'auth', token: 'access-B' });
  });

  it('refetches the open screen after a reconnect', async () => {
    vi.useFakeTimers();
    try {
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const { socket } = await renderConnected();

      act(() => {
        socket.serverClose(1006);
      });
      expect(useRealtimeStore.getState().status).toBe('reconnecting');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1600);
      });
      const next = recorder.latest();
      act(() => {
        next.open();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      act(() => {
        next.ready();
      });

      expect(invalidate).toHaveBeenCalledWith();
      expect(useRealtimeStore.getState().status).toBe('connected');
    } finally {
      vi.useRealTimers();
    }
  });

  it('signs out when the server closes with 4403 (account disabled)', async () => {
    const { socket } = await renderConnected();

    act(() => {
      socket.serverClose(4403);
    });

    expect(onSessionEnded).toHaveBeenCalledWith('account_disabled');
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('signs out on account.updated with is_active false', async () => {
    const { socket } = await renderConnected();

    act(() => {
      socket.receive({
        type: 'account.updated',
        data: { user_id: 'u1', is_active: false },
        id: 'e1',
        ts: '2026-12-21T10:00:00Z',
      });
    });

    expect(onSessionEnded).toHaveBeenCalledWith('account_disabled');
  });

  it('routes job events to the cache and closes the socket on sign-out', async () => {
    const success = vi.spyOn(toast, 'success');
    const { socket } = await renderConnected();

    act(() => {
      socket.receive({
        type: 'job.finished',
        data: {
          website_id: 'w1',
          job: {
            id: 'j1',
            website_id: 'w1',
            status: 'COMPLETED',
            pages_processed: 3,
            chunks_indexed: 9,
            created_at: '2026-12-21T10:00:00Z',
          },
        },
        id: 'e2',
        ts: '2026-12-21T10:00:00Z',
      });
    });
    expect(success).toHaveBeenCalledWith(
      'Indexing finished for your website',
      expect.objectContaining({ description: '3 pages processed, 9 chunks indexed.' }),
    );

    act(() => {
      useAuthStore.getState().clearSession();
    });

    expect(socket.closedWith).toBe(1000);
    expect(useRealtimeStore.getState().status).toBe('idle');
  });
});
