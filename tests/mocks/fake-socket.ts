import type { RealtimeSocket } from '@/services/realtime/realtime.client';

/** In-memory stand-in for the browser WebSocket, driven by the test. */
export class FakeSocket implements RealtimeSocket {
  readyState = 0;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  readonly sent: unknown[] = [];
  closedWith: number | null = null;

  constructor(readonly url: string) {}

  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }

  close(code = 1000): void {
    this.closedWith = code;
    this.readyState = 3;
  }

  /** Server side: accept the connection. */
  open(): void {
    this.readyState = 1;
    this.onopen?.(new Event('open'));
  }

  /** Server side: send a JSON frame. */
  receive(frame: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(frame) }));
  }

  /** Server side: close the connection with `code`. */
  serverClose(code: number): void {
    this.readyState = 3;
    this.onclose?.(new CloseEvent('close', { code }));
  }

  /** The `ready` frame the server sends after a valid auth frame. */
  ready(tokenExpiresAt = Math.floor(Date.now() / 1000) + 900): void {
    this.receive({
      type: 'ready',
      data: {
        socket: 'user',
        user_id: 'user-1',
        token_expires_at: tokenExpiresAt,
        heartbeat_seconds: 25,
        server_time: new Date().toISOString(),
      },
    });
  }
}

/** Collects every socket the client creates. */
export function createSocketRecorder() {
  const sockets: FakeSocket[] = [];
  const createSocket = (url: string) => {
    const socket = new FakeSocket(url);
    sockets.push(socket);
    return socket;
  };
  const latest = () => {
    const socket = sockets.at(-1);
    if (!socket) {
      throw new Error('No socket was opened');
    }
    return socket;
  };
  return { sockets, createSocket, latest };
}
