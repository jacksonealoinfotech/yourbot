import type { ReactNode } from 'react';

import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import { ChatActions } from '@/features/chat/components/ChatActions';
import { ChatSources } from '@/features/chat/components/ChatSources';
import { SuggestedQuestions } from '@/features/chat/components/SuggestedQuestions';
import type { ChatAction, ChatSource } from '@/features/chat/types/chat.types';

export interface AssistantMessageProps {
  /** Rendered as plain text, never as HTML. */
  text: string;
  actions?: readonly ChatAction[];
  sources?: readonly ChatSource[];
  suggestedQuestions?: readonly string[];
  onSuggestedQuestion?: (question: string) => void;
  suggestionsDisabled?: boolean;
  foundInWebsite?: boolean;
  cached?: boolean;
  model?: string | null;
  responseTimeMs?: number | null;
  /** Shown under the text, e.g. a streaming cursor or an error. */
  footer?: ReactNode;
  streaming?: boolean;
}

const NO_ACTIONS: readonly ChatAction[] = [];
const NO_SOURCES: readonly ChatSource[] = [];
const NO_QUESTIONS: readonly string[] = [];

export function AssistantMessage({
  text,
  actions = NO_ACTIONS,
  sources = NO_SOURCES,
  suggestedQuestions = NO_QUESTIONS,
  onSuggestedQuestion,
  suggestionsDisabled,
  foundInWebsite,
  cached,
  model,
  responseTimeMs,
  footer,
  streaming = false,
}: AssistantMessageProps) {
  const details = [
    model ? model : null,
    responseTimeMs !== null && responseTimeMs !== undefined
      ? `${(responseTimeMs / 1000).toFixed(1)} s`
      : null,
  ].filter(Boolean);

  return (
    <div className="max-w-[85%] space-y-3 rounded-lg rounded-tl-sm border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3">
      <p
        className="whitespace-pre-wrap break-words text-sm text-[var(--color-text-primary)]"
        aria-busy={streaming}
      >
        {text}
        {streaming ? (
          <span
            className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-[var(--color-text-muted)] align-text-bottom motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : null}
      </p>
      {footer}
      <ChatActions actions={actions} />
      <ChatSources sources={sources} />
      <SuggestedQuestions
        questions={suggestedQuestions}
        onSelect={onSuggestedQuestion}
        disabled={suggestionsDisabled}
      />
      {foundInWebsite !== undefined || cached || details.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--color-text-muted)]">
          {foundInWebsite === false ? (
            <StatusTag color="warning" className="m-0">
              Not found on your website
            </StatusTag>
          ) : null}
          {foundInWebsite === true ? (
            <StatusTag color="success" className="m-0">
              Found on your website
            </StatusTag>
          ) : null}
          {cached ? (
            <StatusTag color="blue" className="m-0">
              Cached answer
            </StatusTag>
          ) : null}
          {details.length > 0 ? <span>{details.join(' · ')}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

export function UserMessage({ text }: { text: string }) {
  return (
    <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-sm bg-[var(--color-primary)] px-4 py-2.5 text-sm text-white">
      <p className="whitespace-pre-wrap break-words">{text}</p>
    </div>
  );
}
