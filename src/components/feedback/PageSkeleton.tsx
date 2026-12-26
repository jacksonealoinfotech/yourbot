import { cn } from '@/lib/utils';

export interface PageSkeletonProps {
  /** page: header + table; dashboard: header + stat cards + chart; tab: content of a detail tab; form: auth card fields. */
  variant?: 'page' | 'dashboard' | 'tab' | 'form';
  label?: string;
  className?: string;
}

function Bar({ className }: { className?: string }) {
  return <div className={cn('skeleton h-3', className)} />;
}

function TableRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="surface overflow-hidden">
      <div className="flex gap-6 border-b border-[var(--color-border)] bg-[var(--color-bg-canvas)] px-4 py-3.5">
        <Bar className="h-2.5 w-24" />
        <Bar className="h-2.5 w-16" />
        <Bar className="ml-auto h-2.5 w-20" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-6 border-b border-[var(--color-border)] px-4 py-4 last:border-b-0"
        >
          <div className="skeleton h-8 w-8 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Bar className="w-1/3" />
            <Bar className="h-2.5 w-1/5" />
          </div>
          <Bar className="hidden w-16 sm:block" />
          <Bar className="w-12" />
        </div>
      ))}
    </div>
  );
}

/** Layout-shaped placeholder shown while a route chunk loads, so the shell never blanks out. */
export function PageSkeleton({
  variant = 'page',
  label = 'Loading...',
  className,
}: PageSkeletonProps) {
  return (
    <output
      aria-live="polite"
      className={cn(
        'animate-fade-in block',
        (variant === 'page' || variant === 'dashboard') &&
          'mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8',
        variant === 'form' && 'w-full max-w-sm',
        className,
      )}
    >
      {variant === 'form' ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <Bar className="h-5 w-32" />
            <Bar className="w-56" />
          </div>
          {[0, 1].map((index) => (
            <div key={index} className="space-y-2">
              <Bar className="h-2.5 w-20" />
              <div className="skeleton h-10 w-full" />
            </div>
          ))}
          <div className="skeleton h-11 w-full" />
        </div>
      ) : null}

      {variant === 'page' ? (
        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2.5">
              <Bar className="h-6 w-48" />
              <Bar className="w-72 max-w-full" />
            </div>
            <div className="skeleton hidden h-9 w-32 sm:block" />
          </div>
          <TableRows />
        </div>
      ) : null}

      {variant === 'dashboard' ? (
        <div className="space-y-6">
          <div className="space-y-2.5">
            <Bar className="h-6 w-56" />
            <Bar className="w-80 max-w-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="surface space-y-4 p-5">
                <Bar className="h-2.5 w-24" />
                <Bar className="h-7 w-20" />
                <Bar className="h-2.5 w-28" />
              </div>
            ))}
          </div>
          <div className="surface p-5">
            <Bar className="w-40" />
            <div className="skeleton mt-5 h-60 w-full" />
          </div>
        </div>
      ) : null}

      {variant === 'tab' ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="surface space-y-3 p-5">
                <Bar className="h-2.5 w-20" />
                <Bar className="h-6 w-16" />
              </div>
            ))}
          </div>
          <TableRows rows={4} />
        </div>
      ) : null}
      <span className="sr-only">{label}</span>
    </output>
  );
}
