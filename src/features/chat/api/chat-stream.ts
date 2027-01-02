import { appConfig } from '@/config/app.config';
import { API_ENDPOINTS, API_HEADERS, HTTP_STATUS } from '@/constants/api.constants';
import type {
  ChatRequest,
  ChatResponse,
  ChatStreamError,
  ChatStreamMeta,
} from '@/features/chat/types/chat.types';
import { getValidAccessToken, refreshAccessToken } from '@/lib/axios';
import { type SseMessage, SseParser } from '@/services/sse/sse.parser';
import { tokenService } from '@/services/token.service';
import { createApiError, createApiErrorFromResponse } from '@/utils/error.utils';

export interface ChatStreamHandlers {
  onMeta?: (meta: ChatStreamMeta) => void;
  /** Streamed text, in order. Replace it with `final.answer` when the stream completes. */
  onDelta?: (text: string) => void;
}

export type ChatStreamOutcome =
  | { status: 'final'; response: ChatResponse }
  /** An `error` event (or a stream that ended without an answer). */
  | { status: 'error'; error: ChatStreamError }
  | { status: 'aborted' };

export const STREAM_INTERRUPTED: ChatStreamError = {
  code: 'STREAM_INTERRUPTED',
  message: 'The answer was interrupted. Please try again.',
};

function parseJson(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

async function post(
  url: string,
  body: ChatRequest,
  token: string | null,
  signal?: AbortSignal,
): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });
}

/**
 * Asks the playground chatbot and streams the answer (Server-Sent Events over a POST, so
 * `fetch` with a stream reader rather than `EventSource`).
 *
 * Events: `meta` → `delta`* → `final` → `done`, or `error`. Request-level failures (not ready,
 * validation, rate limits) arrive before the stream as the usual error envelope and are thrown
 * as `ApiError`. A 401 is retried once after a token refresh.
 */
export async function streamChat(
  websiteId: string,
  request: ChatRequest,
  handlers: ChatStreamHandlers = {},
  signal?: AbortSignal,
): Promise<ChatStreamOutcome> {
  const url = `${appConfig.api.baseUrl}${API_ENDPOINTS.CHAT.STREAM(websiteId)}`;
  let response: Response;
  try {
    const generation = tokenService.generation;
    const token = await getValidAccessToken();
    response = await post(url, request, token, signal);
    if (
      response.status === HTTP_STATUS.UNAUTHORIZED &&
      token &&
      generation === tokenService.generation
    ) {
      const current = tokenService.getAccessToken();
      const next = current && current !== token ? current : await refreshAccessToken();
      response = await post(url, request, next, signal);
    }
  } catch (error: unknown) {
    if (isAbortError(error)) {
      return { status: 'aborted' };
    }
    if (error instanceof TypeError) {
      throw createApiError({
        message: 'Unable to reach the server. Check your connection and try again.',
        status: 0,
        code: 'NETWORK_ERROR',
        isNetworkError: true,
      });
    }
    throw error;
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw createApiErrorFromResponse(response.status, body, {
      retryAfter: response.headers.get(API_HEADERS.RETRY_AFTER),
      requestId: response.headers.get(API_HEADERS.REQUEST_ID),
    });
  }
  if (!response.body) {
    return { status: 'error', error: STREAM_INTERRUPTED };
  }

  const parser = new SseParser();
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  const state: { final: ChatResponse | null; error: ChatStreamError | null; done: boolean } = {
    final: null,
    error: null,
    done: false,
  };

  const handle = (message: SseMessage) => {
    const data = parseJson(message.data);
    switch (message.event) {
      case 'meta':
        if (isRecord(data) && typeof data.conversation_id === 'string') {
          handlers.onMeta?.(data as unknown as ChatStreamMeta);
        }
        break;
      case 'delta':
        if (isRecord(data) && typeof data.text === 'string' && data.text) {
          handlers.onDelta?.(data.text);
        }
        break;
      case 'final':
        if (isRecord(data) && typeof data.answer === 'string') {
          state.final = data as unknown as ChatResponse;
        }
        break;
      case 'error':
        state.error = {
          code: isRecord(data) && typeof data.code === 'string' ? data.code : 'STREAM_ERROR',
          message:
            isRecord(data) && typeof data.message === 'string'
              ? data.message
              : 'Something went wrong.',
        };
        break;
      case 'done':
        state.done = true;
        break;
      default:
        break;
    }
  };

  // Not every fetch implementation fails a pending read when the request is aborted, so the
  // reader is cancelled explicitly (a cancelled read resolves as `done`).
  const cancelOnAbort = () => {
    reader.cancel().catch(() => undefined);
  };
  signal?.addEventListener('abort', cancelOnAbort, { once: true });

  try {
    while (!state.done) {
      // Chunks must be read in order: one read at a time is the point of a stream.
      // oxlint-disable-next-line no-await-in-loop
      const { value, done } = await reader.read();
      if (done) {
        for (const message of parser.feed(decoder.decode())) {
          handle(message);
        }
        for (const message of parser.flush()) {
          handle(message);
        }
        break;
      }
      for (const message of parser.feed(decoder.decode(value, { stream: true }))) {
        handle(message);
      }
    }
  } catch (error: unknown) {
    if (isAbortError(error) || signal?.aborted) {
      return { status: 'aborted' };
    }
    return { status: 'error', error: STREAM_INTERRUPTED };
  } finally {
    signal?.removeEventListener('abort', cancelOnAbort);
    // Stops reading once `done` arrived (or on failure); harmless on a finished stream.
    reader.cancel().catch(() => undefined);
  }

  if (signal?.aborted) {
    return { status: 'aborted' };
  }
  if (state.error) {
    return { status: 'error', error: state.error };
  }
  if (state.final) {
    return { status: 'final', response: state.final };
  }
  return { status: 'error', error: STREAM_INTERRUPTED };
}
