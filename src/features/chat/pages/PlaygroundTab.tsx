import { Alert } from 'antd';
import { MessageSquarePlus, Send, Square } from 'lucide-react';
import { type KeyboardEvent, type SyntheticEvent, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Input';
import { AssistantMessage, UserMessage } from '@/features/chat/components/AssistantMessage';
import { type PlaygroundTurn, usePlaygroundChat } from '@/features/chat/hooks/usePlaygroundChat';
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
        <p className="text-sm text-[var(--color-text-muted)]">Thinking…</p>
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
  const [draft, setDraft] = useState('');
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
    if (!question.trim() || isStreaming || reason) {
      return;
    }
    setDraft('');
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
      {reason ? (
        <Alert type="info" showIcon title="Not available yet" description={reason} />
      ) : null}

      <Card
        title="Test your chatbot"
        extra={
          <Button
            variant="outline"
            size="small"
            icon={<MessageSquarePlus className="h-4 w-4" aria-hidden="true" />}
            onClick={reset}
            disabled={turns.length === 0}
          >
            New conversation
          </Button>
        }
      >
        <p className="mb-4 text-sm text-[var(--color-text-secondary)]">
          Ask what your visitors would ask. Answers come only from your website&apos;s content,
          exactly as the widget would give them. These chats are listed under Conversations as
          playground tests.
        </p>

        <div
          ref={scrollRef}
          className="max-h-[60vh] min-h-48 overflow-y-auto rounded-md bg-[var(--color-bg-muted)] p-4"
        >
          {turns.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--color-text-muted)]">
              No messages yet. Ask your first question below.
            </p>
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

        <p className="sr-only" aria-live="polite">
          {lastTurn?.status === 'done'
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
              icon={<Send className="h-4 w-4" aria-hidden="true" />}
              disabled={reason !== null || !draft.trim()}
            >
              Send
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
