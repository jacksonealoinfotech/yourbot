import { useEffect, useRef } from 'react';

import { realtimeEvents } from '@/services/realtime/realtime.events';
import type { RealtimeEvent, RealtimeEventType } from '@/services/realtime/realtime.types';

/** Runs `handler` for each socket event of `type` while the component is mounted. */
export function useRealtimeEvent<TType extends RealtimeEventType>(
  type: TType,
  handler: (event: RealtimeEvent<TType>) => void,
): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(
    () =>
      realtimeEvents.on(type, (event) => {
        handlerRef.current(event);
      }),
    [type],
  );
}
