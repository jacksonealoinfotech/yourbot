import { ExternalLink } from '@/components/common/ExternalLink';
import type { ChatSource } from '@/features/chat/types/chat.types';

/** Pages the answer was based on. */
export function ChatSources({ sources }: { sources: readonly ChatSource[] }) {
  if (sources.length === 0) {
    return null;
  }
  return (
    <div className="text-xs">
      <p className="mb-1 font-medium text-[var(--color-text-muted)]">Sources</p>
      <ol className="list-decimal space-y-0.5 pl-4">
        {sources.map((source, index) => (
          <li key={`${source.url}-${String(index)}`} className="break-all">
            <ExternalLink href={source.url} className="text-[var(--color-primary)] hover:underline">
              {source.title ?? source.url}
            </ExternalLink>
          </li>
        ))}
      </ol>
    </div>
  );
}
