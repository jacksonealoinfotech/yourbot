/** One Server-Sent Events message. */
export interface SseMessage {
  /** `message` when the server sent no `event:` field. */
  event: string;
  data: string;
  id?: string;
}

/**
 * Incremental Server-Sent Events parser (the WHATWG event-stream format). Feed it decoded text
 * in arbitrary chunks; it returns every message completed by that chunk. Used for SSE over POST,
 * which `EventSource` cannot do.
 */
export class SseParser {
  private buffer = '';
  private event = '';
  private data: string[] = [];
  private id: string | undefined;

  feed(chunk: string): SseMessage[] {
    this.buffer += chunk;
    const messages: SseMessage[] = [];
    let newline = this.nextLineBreak();
    while (newline !== null) {
      const line = this.buffer.slice(0, newline.index);
      this.buffer = this.buffer.slice(newline.index + newline.length);
      const message = this.processLine(line);
      if (message) {
        messages.push(message);
      }
      newline = this.nextLineBreak();
    }
    return messages;
  }

  /** Dispatches a message left without its blank line when the stream closes. */
  flush(): SseMessage[] {
    const rest = this.buffer;
    this.buffer = '';
    const messages: SseMessage[] = [];
    if (rest) {
      const message = this.processLine(rest);
      if (message) {
        messages.push(message);
      }
    }
    const last = this.dispatch();
    if (last) {
      messages.push(last);
    }
    return messages;
  }

  private nextLineBreak(): { index: number; length: number } | null {
    const match = /\r\n|\r|\n/.exec(this.buffer);
    if (!match) {
      return null;
    }
    // A trailing "\r" may be the first half of "\r\n": wait for the next chunk.
    if (match[0] === '\r' && match.index === this.buffer.length - 1) {
      return null;
    }
    return { index: match.index, length: match[0].length };
  }

  private processLine(line: string): SseMessage | null {
    if (line === '') {
      return this.dispatch();
    }
    if (line.startsWith(':')) {
      return null; // comment / keep-alive
    }
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    switch (field) {
      case 'event':
        this.event = value;
        break;
      case 'data':
        this.data.push(value);
        break;
      case 'id':
        this.id = value;
        break;
      default:
        break; // `retry` and unknown fields do not apply to a single POST
    }
    return null;
  }

  private dispatch(): SseMessage | null {
    if (this.data.length === 0 && !this.event) {
      return null;
    }
    const message: SseMessage = {
      event: this.event || 'message',
      data: this.data.join('\n'),
      ...(this.id === undefined ? {} : { id: this.id }),
    };
    this.event = '';
    this.data = [];
    return message;
  }
}
