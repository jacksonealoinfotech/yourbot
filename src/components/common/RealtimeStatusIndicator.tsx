import { Tooltip } from '@/components/ui/OverlayAndDisplay';
import { cn } from '@/lib/utils';
import type { RealtimeConnectionStatus } from '@/services/realtime/realtime.types';
import { useRealtimeStatus } from '@/stores/realtime.store';

const STATUS_META: Record<
  Exclude<RealtimeConnectionStatus, 'idle'>,
  { label: string; hint: string; dot: string }
> = {
  connecting: {
    label: 'Connecting',
    hint: 'Connecting to live updates.',
    dot: 'bg-[var(--color-text-muted)]',
  },
  connected: {
    label: 'Live',
    hint: 'Indexing progress and changes appear as they happen.',
    dot: 'bg-[var(--color-success)]',
  },
  reconnecting: {
    label: 'Reconnecting',
    hint: 'Live updates are paused. Open screens refresh once reconnected.',
    dot: 'bg-[var(--color-warning)] animate-pulse motion-reduce:animate-none',
  },
  stopped: {
    label: 'Updates paused',
    hint: 'Live updates are unavailable. Indexing progress is still checked every few seconds.',
    dot: 'bg-[var(--color-text-muted)]',
  },
};

/** Small header badge with the realtime connection state, announced politely on change. */
export function RealtimeStatusIndicator({ className }: { className?: string }) {
  const status = useRealtimeStatus();
  if (status === 'idle') {
    return null;
  }
  const meta = STATUS_META[status];

  return (
    <Tooltip title={meta.hint}>
      <output
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs text-[var(--color-text-secondary)]',
          className,
        )}
      >
        <span className={cn('h-2 w-2 rounded-full', meta.dot)} aria-hidden="true" />
        <span className="hidden sm:inline">{meta.label}</span>
        <span className="sr-only sm:hidden">{meta.label}</span>
      </output>
    </Tooltip>
  );
}
