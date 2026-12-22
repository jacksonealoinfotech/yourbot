import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { STREAM_INTERRUPTED, streamChat } from '@/features/chat/api/chat-stream';
import { tokenService } from '@/services/token.service';
import { isApiError } from '@/utils/error.utils';

import { baseUrl, errorEnvelope, mockTokens } from '../mocks/handlers';
import { server } from '../mocks/server';
import { chatResponse, sseFrame, sseResponse } from '../mocks/sse';

const WEBSITE = 'site';
const url = `${baseUrl}${API_ENDPOINTS.CHAT.STREAM(WEBSITE)}`;

describe('streamChat', () => {
  beforeEach(() => {
    tokenService.setTokens(mockTokens({ access_token: 'access-1', refresh_token: 'refresh-1' }));
  });

  it('streams deltas, then returns the final answer, which may differ from the deltas', async () => {
    let auth: string | null = null;
    let body: unknown;
    server.use(
      http.post(url, async ({ request }) => {
        auth = request.headers.get('Authorization');
        body = await request.json();
        return sseResponse([
          sseFrame('meta', { conversation_id: 'conv-1', website_id: WEBSITE }),
          sseFrame('delta', { text: 'Call us at ' }),
          // Split mid-frame, as a network would.
          'event: delta\ndata: {"text":"555',
          '-0100"}\n\n',
          sseFrame('final', chatResponse({ answer: 'Call us at [redacted].' })),
          sseFrame('done', {}),
        ]);
      }),
    );
    const onMeta = vi.fn();
    const deltas: string[] = [];

    const outcome = await streamChat(
      WEBSITE,
      { message: 'phone?', conversation_id: null },
      { onMeta, onDelta: (text) => deltas.push(text) },
    );

    expect(auth).toBe('Bearer access-1');
    expect(body).toEqual({ message: 'phone?', conversation_id: null });
    expect(onMeta).toHaveBeenCalledWith({ conversation_id: 'conv-1', website_id: WEBSITE });
    expect(deltas.join('')).toBe('Call us at 555-0100');
    expect(outcome).toEqual({
      status: 'final',
      response: expect.objectContaining({ answer: 'Call us at [redacted].' }) as unknown,
    });
  });

  it('returns the error event of the stream', async () => {
    server.use(
      http.post(url, () =>
        sseResponse([
          sseFrame('meta', { conversation_id: 'conv-1', website_id: WEBSITE }),
          sseFrame('delta', { text: 'Partial' }),
          sseFrame('error', { code: 'LLM_UNAVAILABLE', message: 'The AI model is unavailable.' }),
          sseFrame('done', {}),
        ]),
      ),
    );

    await expect(streamChat(WEBSITE, { message: 'hi' })).resolves.toEqual({
      status: 'error',
      error: { code: 'LLM_UNAVAILABLE', message: 'The AI model is unavailable.' },
    });
  });

  it('reports a stream that ends without an answer as interrupted', async () => {
    server.use(http.post(url, () => sseResponse([sseFrame('delta', { text: 'Half an ans' })])));

    await expect(streamChat(WEBSITE, { message: 'hi' })).resolves.toEqual({
      status: 'error',
      error: STREAM_INTERRUPTED,
    });
  });

  it('throws request errors (such as WEBSITE_NOT_READY) with their code and request ID', async () => {
    server.use(
      http.post(url, () =>
        errorEnvelope(
          HTTP_STATUS.CONFLICT,
          'WEBSITE_NOT_READY',
          'This website has not been indexed yet.',
        ),
      ),
    );

    const error: unknown = await streamChat(WEBSITE, { message: 'hi' }).catch((e: unknown) => e);

    expect(isApiError(error)).toBe(true);
    expect(error).toMatchObject({
      code: 'WEBSITE_NOT_READY',
      message: 'This website has not been indexed yet.',
      requestId: 'req-test-123',
    });
  });

  it('refreshes the token once on 401, then retries', async () => {
    const seen: (string | null)[] = [];
    server.use(
      http.post(url, ({ request }) => {
        seen.push(request.headers.get('Authorization'));
        if (seen.length === 1) {
          return errorEnvelope(HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_FAILED', 'Expired.');
        }
        return sseResponse([sseFrame('final', chatResponse()), sseFrame('done', {})]);
      }),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, () =>
        HttpResponse.json(mockTokens({ access_token: 'access-2' })),
      ),
    );

    const outcome = await streamChat(WEBSITE, { message: 'hi' });

    expect(seen).toEqual(['Bearer access-1', 'Bearer access-2']);
    expect(outcome.status).toBe('final');
  });

  it('stops when aborted', async () => {
    let release: () => void = () => undefined;
    server.use(
      http.post(url, () =>
        sseResponse(
          [sseFrame('delta', { text: 'a' }), sseFrame('delta', { text: 'b' })],
          () =>
            new Promise<void>((resolve) => {
              release = resolve;
            }),
        ),
      ),
    );
    const controller = new AbortController();
    const deltas: string[] = [];

    const pending = streamChat(
      WEBSITE,
      { message: 'hi' },
      {
        onDelta: (text) => {
          deltas.push(text);
          controller.abort();
        },
      },
      controller.signal,
    );

    await expect(pending).resolves.toEqual({ status: 'aborted' });
    release();
    expect(deltas).toEqual(['a']);
  });
});
