import {
  REALTIME_CLOSE_CODES,
  type RealtimeConnectionStatus,
  type RealtimeMessage,
  type RealtimeReadyData,
} from '@/services/realtime/realtime.types';

/** The subset of the browser WebSocket the client uses (a fake one is injected in tests). */
export interface RealtimeSocket {
  readonly readyState: number;
  onopen: ((event: Event) => void) | null;
  onmessage: ((event: MessageEvent) => void) | null;
  onclose: ((event: CloseEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

const SOCKET_OPEN = 1;

export interface RealtimeClientOptions {
  url: string;
  /** A valid access token (refreshed first when close to expiry), or `null` when signed out. */
  getToken: () => Promise<string | null>;
  /** Forces a token refresh; used after a 4401 close. */
  refreshAccessToken: () => Promise<unknown>;
  onEvent: (message: RealtimeMessage) => void;
  /** Called after every reconnect: events sent while disconnected are not replayed. */
  onReconnected: () => void;
  /** 4403 on the user socket: the account is disabled or no longer exists. */
  onAccountDisabled: () => void;
  onStatusChange: (status: RealtimeConnectionStatus) => void;
  createSocket?: (url: string) => RealtimeSocket;
  random?: () => number;
}

export const RECONNECT_BASE_DELAY_MS = 1000;
export const RECONNECT_MAX_DELAY_MS = 30_000;
/** Too many sockets for this account (other tabs): wait longer before trying again. */
export const TOO_MANY_SOCKETS_DELAY_MS = 60_000;
/** Ask for a fresh token this long before the server's expiry. */
const TOKEN_RENEW_LEAD_MS = 25_000;
/** Missed heartbeats tolerated before the connection is treated as dead. */
const HEARTBEAT_TOLERANCE = 2.5;

function parseFrame(raw: unknown): { type: string; data?: unknown } | null {
  if (typeof raw !== 'string') {
    return null;
  }
  try {
    const frame: unknown = JSON.parse(raw);
    if (
      typeof frame === 'object' &&
      frame !== null &&
      'type' in frame &&
      typeof frame.type === 'string'
    ) {
      return frame as { type: string; data?: unknown };
    }
  } catch {
    // Not JSON: ignored, like any other frame the client does not understand.
  }
  return null;
}

function isReadyData(data: unknown): data is RealtimeReadyData {
  return (
    typeof data === 'object' &&
    data !== null &&
    'token_expires_at' in data &&
    typeof data.token_expires_at === 'number'
  );
}

/**
 * The user panel's single realtime socket.
 *
 * - The token goes in the first frame, never in the URL.
 * - Reconnects with exponential backoff and jitter; after a 4401 it refreshes the token first.
 * - 4403 stops for good (account disabled). Every reconnect triggers `onReconnected`, because
 *   the server does not replay missed events.
 * - Renews the token on the open socket before it expires, and treats a silent connection
 *   (no heartbeat) as dropped.
 */
export class RealtimeClient {
  private socket: RealtimeSocket | null = null;
  private status: RealtimeConnectionStatus = 'idle';
  private running = false;
  private attempt = 0;
  private hasConnectedBefore = false;
  private authenticated = false;
  private refreshBeforeConnect = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private renewTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatMs = 25_000 * HEARTBEAT_TOLERANCE;

  constructor(private readonly options: RealtimeClientOptions) {}

  getStatus(): RealtimeConnectionStatus {
    return this.status;
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.attempt = 0;
    this.hasConnectedBefore = false;
    void this.connect();
  }

  stop(): void {
    this.running = false;
    this.clearTimers();
    this.closeSocket(REALTIME_CLOSE_CODES.NORMAL);
    this.setStatus('idle');
  }

  /** Sends a newer access token on the open socket (call after every HTTP token refresh). */
  reauthenticate(token: string): void {
    if (this.authenticated && this.socket?.readyState === SOCKET_OPEN) {
      this.socket.send(JSON.stringify({ type: 'auth', token }));
    }
  }

  /** Skips the backoff wait, for example when the browser comes back online. */
  reconnectNow(): void {
    if (this.running && this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
      void this.connect();
    }
  }

  private async connect(): Promise<void> {
    this.setStatus(this.hasConnectedBefore || this.attempt > 0 ? 'reconnecting' : 'connecting');

    if (this.refreshBeforeConnect) {
      this.refreshBeforeConnect = false;
      try {
        await this.options.refreshAccessToken();
      } catch {
        // A rejected refresh ends the session (the provider then stops this client);
        // a network failure is retried with backoff.
        this.scheduleReconnect();
        return;
      }
      if (!this.running) {
        return;
      }
    }

    const createSocket = this.options.createSocket ?? ((url: string) => new WebSocket(url));
    const socket = createSocket(this.options.url);
    this.socket = socket;
    this.authenticated = false;

    socket.onopen = () => {
      void this.sendAuth(socket);
    };
    socket.onmessage = (event) => {
      if (socket === this.socket) {
        this.handleFrame(event.data);
      }
    };
    socket.onclose = (event) => {
      if (socket === this.socket) {
        this.handleClose(event.code);
      }
    };
    socket.onerror = () => {
      // A close event always follows; reconnecting is handled there.
    };
  }

  private async sendAuth(socket: RealtimeSocket): Promise<void> {
    let token: string | null;
    try {
      token = await this.options.getToken();
    } catch {
      if (socket === this.socket) {
        socket.close(REALTIME_CLOSE_CODES.NORMAL);
        this.handleClose(REALTIME_CLOSE_CODES.NORMAL);
      }
      return;
    }
    if (socket !== this.socket || socket.readyState !== SOCKET_OPEN) {
      return;
    }
    if (!token) {
      this.stop();
      return;
    }
    socket.send(JSON.stringify({ type: 'auth', token }));
  }

  private handleFrame(raw: unknown): void {
    const frame = parseFrame(raw);
    this.armHeartbeat();
    if (!frame) {
      return;
    }
    switch (frame.type) {
      case 'ready': {
        const reconnected = this.hasConnectedBefore;
        this.authenticated = true;
        this.hasConnectedBefore = true;
        this.attempt = 0;
        if (isReadyData(frame.data)) {
          this.heartbeatMs = frame.data.heartbeat_seconds * 1000 * HEARTBEAT_TOLERANCE;
          this.scheduleTokenRenewal(frame.data.token_expires_at, frame.data.server_time);
          this.armHeartbeat();
        }
        this.setStatus('connected');
        if (reconnected) {
          this.options.onReconnected();
        }
        return;
      }
      case 'auth_ok': {
        const data = frame.data;
        if (
          typeof data === 'object' &&
          data !== null &&
          'expires_at' in data &&
          typeof data.expires_at === 'number'
        ) {
          this.scheduleTokenRenewal(data.expires_at);
        }
        return;
      }
      case 'ping':
      case 'pong':
      case 'error':
        return;
      default:
        if (this.authenticated) {
          this.options.onEvent(frame as RealtimeMessage);
        }
    }
  }

  private handleClose(code: number): void {
    this.socket = null;
    this.authenticated = false;
    this.clearTimers();
    if (!this.running) {
      return;
    }
    switch (code) {
      case REALTIME_CLOSE_CODES.FORBIDDEN:
        this.running = false;
        this.setStatus('idle');
        this.options.onAccountDisabled();
        return;
      case REALTIME_CLOSE_CODES.POLICY_VIOLATION:
        // The server rejected our frames: retrying would repeat it.
        this.running = false;
        this.setStatus('stopped');
        return;
      case REALTIME_CLOSE_CODES.UNAUTHORIZED:
        this.refreshBeforeConnect = true;
        this.scheduleReconnect();
        return;
      case REALTIME_CLOSE_CODES.TOO_MANY_SOCKETS:
        this.scheduleReconnect(TOO_MANY_SOCKETS_DELAY_MS);
        return;
      default:
        this.scheduleReconnect();
    }
  }

  private scheduleReconnect(minimumDelayMs = 0): void {
    if (!this.running) {
      return;
    }
    const random = this.options.random ?? Math.random;
    const backoff = Math.min(RECONNECT_MAX_DELAY_MS, RECONNECT_BASE_DELAY_MS * 2 ** this.attempt);
    const delay = Math.max(minimumDelayMs, backoff) + random() * 500;
    this.attempt += 1;
    this.setStatus('reconnecting');
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, delay);
  }

  /** Renews before the server closes the socket (it allows 30 s past expiry). */
  private scheduleTokenRenewal(expiresAtSeconds: number, serverTime?: string): void {
    if (this.renewTimer !== null) {
      clearTimeout(this.renewTimer);
    }
    const serverNow = serverTime ? Date.parse(serverTime) : Number.NaN;
    const clockOffset = Number.isNaN(serverNow) ? 0 : Date.now() - serverNow;
    const delay = expiresAtSeconds * 1000 + clockOffset - TOKEN_RENEW_LEAD_MS - Date.now();
    this.renewTimer = setTimeout(
      () => {
        this.renewTimer = null;
        // A refresh notifies the token listeners, which call `reauthenticate`.
        void this.options.getToken().catch(() => undefined);
      },
      Math.max(0, delay),
    );
  }

  private armHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearTimeout(this.heartbeatTimer);
    }
    const socket = this.socket;
    if (!socket) {
      return;
    }
    this.heartbeatTimer = setTimeout(() => {
      this.heartbeatTimer = null;
      if (socket === this.socket) {
        socket.close(REALTIME_CLOSE_CODES.HEARTBEAT_TIMEOUT, 'Heartbeat timeout');
        this.handleClose(REALTIME_CLOSE_CODES.HEARTBEAT_TIMEOUT);
      }
    }, this.heartbeatMs);
  }

  private closeSocket(code: number): void {
    const socket = this.socket;
    this.socket = null;
    this.authenticated = false;
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close(code);
    }
  }

  private clearTimers(): void {
    for (const timer of [this.reconnectTimer, this.renewTimer, this.heartbeatTimer]) {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
    this.reconnectTimer = null;
    this.renewTimer = null;
    this.heartbeatTimer = null;
  }

  private setStatus(status: RealtimeConnectionStatus): void {
    if (this.status !== status) {
      this.status = status;
      this.options.onStatusChange(status);
    }
  }
}
