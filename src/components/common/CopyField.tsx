import { Check, Copy } from 'lucide-react';
import { useId, useRef } from 'react';

import { Button } from '@/components/ui/Button';
import { type CopyState, useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { cn } from '@/lib/utils';

export interface CopyFieldProps {
  label: string;
  value: string;
  /** Wraps long values over several lines (snippets) instead of one scrolling line (keys). */
  multiline?: boolean;
  /** Height of a multiline field. */
  rows?: number;
  onCopied?: () => void;
  className?: string;
}

const STATUS_TEXT: Record<CopyState, string> = {
  idle: '',
  copied: 'Copied to the clipboard.',
  failed: 'Copying failed. The text is selected: press Ctrl+C or ⌘C to copy it.',
};

/** A read-only value with a copy button, for keys and code snippets. */
export function CopyField({
  label,
  value,
  multiline = false,
  rows = 3,
  onCopied,
  className,
}: CopyFieldProps) {
  const id = useId();
  const statusId = `${id}-status`;
  const fieldRef = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const { copy, state } = useCopyToClipboard();

  const handleCopy = async () => {
    const ok = await copy(value);
    if (ok) {
      onCopied?.();
    } else {
      fieldRef.current?.focus();
      fieldRef.current?.select();
    }
  };

  const fieldClass =
    'w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg-muted)] px-3 py-2 font-mono text-xs text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]';

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-[var(--color-text-primary)]">
          {label}
        </label>
        <Button
          variant="outline"
          size="small"
          icon={
            state === 'copied' ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )
          }
          onClick={() => void handleCopy()}
          aria-describedby={statusId}
        >
          {state === 'copied' ? 'Copied' : `Copy ${label.toLowerCase()}`}
        </Button>
      </div>
      {multiline ? (
        <textarea
          id={id}
          ref={fieldRef}
          readOnly
          value={value}
          rows={rows}
          spellCheck={false}
          className={cn(fieldClass, 'resize-none break-all')}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
        />
      ) : (
        <input
          id={id}
          ref={fieldRef}
          readOnly
          value={value}
          spellCheck={false}
          autoComplete="off"
          className={fieldClass}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
        />
      )}
      <output
        id={statusId}
        aria-live="polite"
        className="block min-h-4 text-xs text-[var(--color-text-muted)]"
      >
        {STATUS_TEXT[state]}
      </output>
    </div>
  );
}
