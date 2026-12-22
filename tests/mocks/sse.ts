import { HttpResponse } from 'msw';

export interface SseFrame {
  event: string;
  data: unknown;
}

export function sseFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * A streamed `text/event-stream` response. `chunks` are sent one by one; `gate` (optional)
 * is awaited before each chunk after the first, so a test can observe intermediate states.
 */
export function sseResponse(chunks: string[], gate?: () => Promise<void>): HttpResponse<string> {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const [index, chunk] of chunks.entries()) {
        if (index > 0 && gate) {
          // Chunks are sent in order, each after the test opens the gate.
          // oxlint-disable-next-line no-await-in-loop
          await gate();
        }
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new HttpResponse(stream as unknown as string, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

/** A `ChatResponse` as the `final` event carries it. */
export function chatResponse(overrides: Record<string, unknown> = {}) {
  return {
    conversation_id: 'conv-1',
    website_id: 'site',
    message_id: 'msg-1',
    answer: 'Plans start at $10 per month.',
    actions: [],
    sources: [],
    suggested_questions: [],
    metadata: { model: 'qwen3', response_time_ms: 1200, cached: false, found_in_website: true },
    ...overrides,
  };
}
