import { create } from 'zustand';

import type { RealtimeConnectionStatus } from '@/services/realtime/realtime.types';

interface RealtimeState {
  status: RealtimeConnectionStatus;
  setStatus: (status: RealtimeConnectionStatus) => void;
}

export const useRealtimeStore = create<RealtimeState>((set) => ({
  status: 'idle',
  setStatus: (status) => {
    set({ status });
  },
}));

export const useRealtimeStatus = () => useRealtimeStore((state) => state.status);
/** True while live events arrive, so screens can skip their polling fallback. */
export const useIsRealtimeLive = () => useRealtimeStore((state) => state.status === 'connected');
