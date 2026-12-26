import { Alert, Switch } from 'antd';
import { MessageSquarePlus, Microscope, Send, Sparkles, Square } from 'lucide-react';
import { type KeyboardEvent, type SyntheticEvent, useEffect, useId, useRef, useState } from 'react';

import { SectionHeader } from '@/components/layout/SectionHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Input';
import {
  AssistantMessage,
  TypingIndicator,
  UserMessage,
} from '@/features/chat/components/AssistantMessage';
import { ExplainPanel } from '@/features/chat/components/ExplainPanel';
import { SuggestedQuestions } from '@/features/chat/components/SuggestedQuestions';
import { useExplainQuestion } from '@/features/chat/hooks/useExplainQuestion';
import { type PlaygroundTurn, usePlaygroundChat } from '@/features/chat/hooks/usePlaygroundChat';
import { useStarterQuestionsQuery } from '@/features/websites/hooks/useWebsites';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { Website } from '@/features/websites/types/website.types';
import { isWebsiteChatReady, WEBSITE_STATUS_META } from '@/features/websites/utils/website.utils';

/** `ChatRequest.message` limit; the server may enforce a lower one and says so. */
const MESSAGE_MAX_LENGTH = 8000;

function unavailableReason(website: Website): string | null {
  if (website.is_suspended) {
    return 'This website is suspended, so its chatbot does not answer.';
  }
  if (!isWebsiteChatReady(website)) {
    return `The chatbot answers once indexing finishes (current status: ${WEBSITE_STATUS_META[
      website.status
    ].label.toLowerCase()}).`;
  }
  return null;
}

function TurnView({
  turn,
  onSuggestedQuestion,
  busy,
}: {
  turn: PlaygroundTurn;
  onSuggestedQuestion: (question: string) => void;
  busy: boolean;
}) {
  const response = turn.response;
  let footer: React.ReactNode = null;
  if (turn.status === 'error' && turn.error) {
    footer = (
      <Alert
        type="error"
        showIcon
        title={turn.error.message}
        description={turn.error.detail}
        className="text-xs"
      />
    );
  } else if (turn.status === 'stopped') {
    footer = <p className="text-xs text-[var(--color-text-muted)]">Stopped.</p>;
  }

  return (
    <li className="space-y-3">
      <UserMessage text={turn.question} />
      {turn.status === 'streaming' && !turn.answer ? (
        <TypingIndicator />
      ) : (
        <AssistantMessage
          text={turn.answer || (turn.status === 'error' ? 'No answer.' : '')}
          streaming={turn.status === 'streaming'}
          actions={response?.actions}
          sources={response?.sources}
          suggestedQuestions={response?.suggested_questions}
          onSuggestedQuestion={onSuggestedQuestion}
          suggestionsDisabled={busy}
          foundInWebsite={response?.metadata.found_in_website}
          cached={response?.metadata.cached}
          model={response?.metadata.model}
          responseTimeMs={response?.metadata.response_time_ms}
          footer={footer}
        />
      )}
    </li>
  );
}

export function PlaygroundTab() {
  const { website } = useWebsiteDetailContext();
  const { turns, isStreaming, send, stop, reset } = usePlaygroundChat(website.id);
  const explain = useExplainQuestion(website.id);
  const startersQuery = useStarterQuestionsQuery(website.id);
  const [explainMode, setExplainMode] = useState(false);
  const explainSwitchId = useId();
  const [draft, setDraft] = useState('');
  const busy = isStreaming || explain.isPending;
  const scrollRef = useRef<HTMLDivElement>(null);
  const reason = unavailableReason(website);
  const lastTurn = turns.at(-1);

  // Keep the newest message (and the streaming text) in view.
  useEffect(() => {
    const container = scrollRef.current;
    if (container && turns.length > 0) {
      container.scrollTop = container.scrollHeight;
    }
  }, [turns]);

  const submit = (question: string) => {
    if (!question.trim() || busy || reason) {
      return;
    }
    setDraft('');
    if (explainMode) {
      // No conversation: explain mode adds nothing to the history.
      explain.mutate(question.trim());
      return;
    }
    void send(question);
  };

  const onSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(draft);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit(draft);
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Playground"
        description="Ask what your visitors would ask. Answers come only from your website's content, exactly as the widget would give them. These chats are listed under Conversations as playground tests."
      />
      {reason ? (
        <Alert type="info" showIcon title="Not available yet" description={reason} />
      ) : null}

      <Card
        title="Test your chatbot"
        extra={
          explainMode ? null : (
            <Button
              variant="outline"
              size="small"
              icon={<MessageSquarePlus className="h-4 w-4" aria-hidden="true" />}
              onClick={reset}
              disabled={turns.length === 0}
            >
              New conversation
            </Button>
          )
        }
      >
        <div className="mb-3 flex items-center gap-2">
          <Switch
            id={explainSwitchId}
            size="small"
            checked={explainMode}
            disabled={busy}
            onChange={setExplainMode}
          />
          <label
            htmlFor={explainSwitchId}
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-text-primary)]"
          >
            <Microscope className="h-4 w-4" aria-hidden="true" />
            Explain answer
          </label>
        </div>
        {explainMode ? (
          <p className="mb-4 text-sm text-[var(--color-text-secondary)]">
            Explain mode answers one question at a time and shows how the answer was built. Nothing
            is saved, cached or counted, and your conversation is kept for when you switch back.
          </p>
        ) : null}

        {explainMode ? (
          <div
            className="min-h-48 rounded-md border border-[var(--color-border)] p-4"
            aria-live="polite"
          >
            <ExplainPanel
              websiteId={website.id}
              result={explain.data}
              error={explain.error}
              isPending={explain.isPending}
              submittedAt={explain.submittedAt}
            />
          </div>
        ) : (
          <div
            ref={scrollRef}
            className="h-[52vh] min-h-80 overflow-y-auto rounded-xl bg-[var(--color-bg-canvas)] p-4 sm:p-5"
          >
            {turns.length === 0 ? (
              <div className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">
                    Ask your first question
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                    {reason
                      ? 'You can start once the chatbot is ready.'
                      : startersQuery.data?.questions.length
                        ? 'Type below, or start with one of these.'
                        : 'Type it below.'}
                  </p>
                </div>
                {reason ? null : (
                  <div className="[&_ul]:justify-center">
                    <SuggestedQuestions
                      questions={startersQuery.data?.questions ?? []}
                      onSelect={submit}
                    />
                  </div>
                )}
              </div>
            ) : (
              <ol className="space-y-5" aria-label="Conversation">
                {turns.map((turn) => (
                  <TurnView
                    key={turn.id}
                    turn={turn}
                    onSuggestedQuestion={submit}
                    busy={isStreaming}
                  />
                ))}
              </ol>
            )}
          </div>
        )}

        <p className="sr-only" aria-live="polite">
          {explainMode
            ? ''
            : lastTurn?.status === 'done'
              ? 'Answer received.'
              : lastTurn?.status === 'error'
                ? 'The answer failed.'
                : ''}
        </p>

        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label htmlFor="playground-message" className="sr-only">
            Your question
          </label>
          <Textarea
            id="playground-message"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            onKeyDown={onKeyDown}
            placeholder={
              reason
                ? 'Not available yet'
                : explainMode
                  ? 'Ask a question to explain… (Enter to send)'
                  : 'Ask a question… (Enter to send, Shift+Enter for a new line)'
            }
            autoSize={{ minRows: 1, maxRows: 6 }}
            maxLength={MESSAGE_MAX_LENGTH}
            disabled={reason !== null}
            className="flex-1"
          />
          {isStreaming ? (
            <Button
              variant="outline"
              icon={<Square className="h-4 w-4" aria-hidden="true" />}
              onClick={stop}
            >
              Stop
            </Button>
          ) : (
            <Button
              variant="primary"
              htmlType="submit"
              disabled={reason !== null || !draft.trim()}
              loading={explain.isPending}
              icon={
                explainMode ? (
                  <Microscope className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )
              }
            >
              {explainMode ? 'Explain' : 'Send'}
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
