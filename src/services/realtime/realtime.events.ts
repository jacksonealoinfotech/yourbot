import type {
  RealtimeEvent,
  RealtimeEventType,
  RealtimeMessage,
} from '@/services/realtime/realtime.types';

type Handler<TType extends RealtimeEventType> = (event: RealtimeEvent<TType>) => void;

/**
 * Routes socket events to whoever registered for their type: features (cache updates) and
 * screens (for example, leaving a deleted website). Unknown types are ignored.
 */
class RealtimeEventBus {
  private readonly handlers = new Map<string, Set<(event: RealtimeMessage) => void>>();

  on<TType extends RealtimeEventType>(type: TType, handler: Handler<TType>): () => void {
    const untyped = handler as (event: RealtimeMessage) => void;
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(untyped);
    return () => {
      set.delete(untyped);
    };
  }

  emit(message: RealtimeMessage): void {
    const set = this.handlers.get(message.type);
    if (!set) {
      return;
    }
    for (const handler of [...set]) {
      try {
        handler(message);
      } catch {
        // One failing handler must not stop the others or the socket.
      }
    }
  }
}

export const realtimeEvents = new RealtimeEventBus();
