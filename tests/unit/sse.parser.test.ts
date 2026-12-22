import { describe, expect, it } from 'vitest';

import { SseParser } from '@/services/sse/sse.parser';

const STREAM =
  'event: meta\ndata: {"conversation_id":"c1"}\n\n' +
  'event: delta\ndata: {"text":"Hel"}\n\n' +
  'event: delta\ndata: {"text":"lo"}\n\n' +
  'event: final\ndata: {"answer":"Hello"}\n\n' +
  'event: done\ndata: {}\n\n';

describe('SseParser', () => {
  it('parses a whole stream into events in order', () => {
    const messages = new SseParser().feed(STREAM);
    expect(messages.map((m) => m.event)).toEqual(['meta', 'delta', 'delta', 'final', 'done']);
    expect(messages[1]?.data).toBe('{"text":"Hel"}');
  });

  it('gives the same result however the stream is split into chunks', () => {
    const parser = new SseParser();
    // One character at a time (the stream is ASCII, so code units are characters).
    const messages = Array.from({ length: STREAM.length }, (_, index) =>
      STREAM.charAt(index),
    ).flatMap((char) => parser.feed(char));
    expect(messages).toEqual(new SseParser().feed(STREAM));
  });

  it('handles CRLF and a CRLF split across chunks', () => {
    const parser = new SseParser();
    const first = parser.feed('event: delta\r\ndata: {"text":"a"}\r');
    const second = parser.feed('\n\r\n');
    expect(first).toEqual([]);
    expect(second).toEqual([{ event: 'delta', data: '{"text":"a"}' }]);
  });

  it('joins multi-line data, ignores comments and defaults the event name', () => {
    const messages = new SseParser().feed(': keep-alive\ndata: line 1\ndata: line 2\nid: 7\n\n');
    expect(messages).toEqual([{ event: 'message', data: 'line 1\nline 2', id: '7' }]);
  });

  it('keeps a value without the optional space after the colon', () => {
    expect(new SseParser().feed('event:error\ndata:{"code":"X"}\n\n')).toEqual([
      { event: 'error', data: '{"code":"X"}' },
    ]);
  });

  it('dispatches a last message without its blank line on flush', () => {
    const parser = new SseParser();
    expect(parser.feed('event: done\ndata: {}')).toEqual([]);
    expect(parser.flush()).toEqual([{ event: 'done', data: '{}' }]);
  });
});
