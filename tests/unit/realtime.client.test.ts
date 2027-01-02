import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RealtimeClient,
  type RealtimeClientOptions,
  TOO_MANY_SOCKETS_DELAY_MS,
} from '@/services/realtime/realtime.client';
import type { RealtimeConnectionStatus } from '@/services/realtime/realtime.types';

import { createSocketRecorder } from '../mocks/fake-socket';

const URL = 'ws://api.test/api/v1/ws/user';

function setup(overrides: Partial<RealtimeClientOptions> = {}) {
  const recorder = createSocketRecorder();
  const statuses: RealtimeConnectionStatus[] = [];
  let token = 'access-1';
  const options = {
    url: URL,
    getToken: vi.fn(() => Promise.resolve<string | null>(token)),
    refreshAccessToken: vi.fn(() => {
      token = 'access-refreshed';
      return Promise.resolve(token);
    }),
    onEvent: vi.fn(),
    onReconnected: vi.fn(),
    onAccountDisabled: vi.fn(),
    onStatusChange: (status: RealtimeConnectionStatus) => {
      statuses.push(status);
    },
    createSocket: recorder.createSocket,
    random: () => 0,
    ...overrides,
  };
  const client = new RealtimeClient(options);
  return { client, options, statuses, ...recorder };
}

/** Lets the client's awaited token lookups settle. */
async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

async function connect(env: ReturnType<typeof setup>) {
  const socket = env.latest();
  socket.open();
  await flush();
  socket.ready();
  return socket;
}

describe('RealtimeClient', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the token in the first frame, never in the URL, then reports connected', async () => {
    const env = setup();
    env.client.start();
    const socket = env.latest();

    expect(socket.url).toBe(URL);
    expect(env.statuses).toEqual(['connecting']);

    socket.open();
    await flush();
    expect(socket.sent).toEqual([{ type: 'auth', token: 'access-1' }]);

    socket.ready();
    expect(env.client.getStatus()).toBe('connected');
    expect(env.options.onReconnected).not.toHaveBeenCalled();
  });

  it('delivers domain events only after the server accepted the token', async () => {
    const env = setup();
    env.client.start();
    const socket = env.latest();
    socket.open();
    await flush();

    socket.receive({ type: 'website.updated', data: {}, id: 'e0', ts: 't' });
    expect(env.options.onEvent).not.toHaveBeenCalled();

    socket.ready();
    socket.receive({ type: 'ping' });
    socket.receive({ type: 'job.updated', data: { website_id: 'w1' }, id: 'e1', ts: 't' });
    socket.onmessage?.(new MessageEvent('message', { data: 'not json' }));

    expect(env.options.onEvent).toHaveBeenCalledTimes(1);
    expect(env.options.onEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'job.updated', id: 'e1' }),
    );
  });

  it('re-authenticates the open socket with a refreshed token', async () => {
    const env = setup();
    env.client.start();
    const socket = await connect(env);

    env.client.reauthenticate('access-2');

    expect(socket.sent.at(-1)).toEqual({ type: 'auth', token: 'access-2' });
    expect(env.sockets).toHaveLength(1);
  });

  it('renews the token before the server expiry', async () => {
    const getToken = vi.fn(() => Promise.resolve<string | null>('access-1'));
    const env = setup({ getToken });
    env.client.start();
    const socket = env.latest();
    socket.open();
    await flush();
    socket.ready(Math.floor(Date.now() / 1000) + 60);
    getToken.mockClear();

    await vi.advanceTimersByTimeAsync(34_000);
    expect(getToken).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);

    expect(getToken).toHaveBeenCalledTimes(1);
  });

  it('reconnects with backoff after a drop, then asks for a refetch', async () => {
    const env = setup();
    env.client.start();
    await connect(env);

    env.latest().serverClose(1006);
    expect(env.client.getStatus()).toBe('reconnecting');

    await vi.advanceTimersByTimeAsync(999);
    expect(env.sockets).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(env.sockets).toHaveLength(2);

    await connect(env);
    expect(env.client.getStatus()).toBe('connected');
    expect(env.options.onReconnected).toHaveBeenCalledTimes(1);
  });

  it('doubles the delay on each failed attempt and resets it after connecting', async () => {
    const env = setup();
    env.client.start();
    env.latest().serverClose(1006);
    await vi.advanceTimersByTimeAsync(1000);
    env.latest().serverClose(1006);
    await vi.advanceTimersByTimeAsync(1999);
    expect(env.sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(env.sockets).toHaveLength(3);

    await connect(env);
    env.latest().serverClose(1011);
    await vi.advanceTimersByTimeAsync(1000);
    expect(env.sockets).toHaveLength(4);
  });

  it('refreshes the token before reconnecting after 4401', async () => {
    const env = setup();
    env.client.start();
    await connect(env);

    env.latest().serverClose(4401);
    await vi.advanceTimersByTimeAsync(1000);

    expect(env.options.refreshAccessToken).toHaveBeenCalledTimes(1);
    const socket = env.latest();
    expect(env.sockets).toHaveLength(2);
    socket.open();
    await flush();
    expect(socket.sent).toEqual([{ type: 'auth', token: 'access-refreshed' }]);
  });

  it('keeps retrying when the refresh fails on the network', async () => {
    const refreshAccessToken = vi.fn(() => Promise.reject(new Error('offline')));
    const env = setup({ refreshAccessToken });
    env.client.start();
    await connect(env);

    env.latest().serverClose(4401);
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(env.sockets).toHaveLength(1);
    expect(env.client.getStatus()).toBe('reconnecting');

    await vi.advanceTimersByTimeAsync(2000);
    expect(env.sockets).toHaveLength(2);
  });

  it('stops for good on 4403 and reports the disabled account', async () => {
    const env = setup();
    env.client.start();
    await connect(env);

    env.latest().serverClose(4403);
    await vi.advanceTimersByTimeAsync(120_000);

    expect(env.options.onAccountDisabled).toHaveBeenCalledTimes(1);
    expect(env.sockets).toHaveLength(1);
    expect(env.client.getStatus()).toBe('idle');
  });

  it('waits at least a minute when the account has too many sockets', async () => {
    const env = setup();
    env.client.start();
    env.latest().open();
    await flush();

    env.latest().serverClose(4429);
    await vi.advanceTimersByTimeAsync(TOO_MANY_SOCKETS_DELAY_MS - 1);
    expect(env.sockets).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(env.sockets).toHaveLength(2);
  });

  it('treats a silent connection as dropped', async () => {
    const env = setup();
    env.client.start();
    const socket = await connect(env);

    await vi.advanceTimersByTimeAsync(25_000 * 2.5);

    expect(socket.closedWith).toBe(4000);
    expect(env.client.getStatus()).toBe('reconnecting');
  });

  it('closes and stays closed after stop (sign-out)', async () => {
    const env = setup();
    env.client.start();
    const socket = await connect(env);

    env.client.stop();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(socket.closedWith).toBe(1000);
    expect(env.sockets).toHaveLength(1);
    expect(env.client.getStatus()).toBe('idle');
  });

  it('stops when there is no session to authenticate with', async () => {
    const env = setup({ getToken: vi.fn(() => Promise.resolve(null)) });
    env.client.start();
    env.latest().open();
    await flush();

    expect(env.latest().sent).toEqual([]);
    expect(env.client.getStatus()).toBe('idle');
  });

  it('reconnects at once when the browser comes back online', async () => {
    const env = setup();
    env.client.start();
    await connect(env);
    env.latest().serverClose(1006);

    env.client.reconnectNow();
    await flush();

    expect(env.sockets).toHaveLength(2);
  });
});
