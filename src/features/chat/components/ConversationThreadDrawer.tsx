import { Trash2 } from 'lucide-react';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Drawer, Skeleton, StatusTag } from '@/components/ui/OverlayAndDisplay';
import { AssistantMessage, UserMessage } from '@/features/chat/components/AssistantMessage';
import {
  useConversationMessagesQuery,
  useConversationQuery,
} from '@/features/chat/hooks/useConversations';
import type { Conversation } from '@/features/chat/types/chat.types';
import { conversationTitle } from '@/features/chat/utils/chat.utils';
import { formatDateTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

export interface ConversationThreadDrawerProps {
  websiteId: string;
  conversationId: string | null;
  onClose: () => void;
  onDelete: (conversation: Conversation) => void;
}

/** One conversation, oldest message first, with the same actions and sources as the playground. */
export function ConversationThreadDrawer({
  websiteId,
  conversationId,
  onClose,
  onDelete,
}: ConversationThreadDrawerProps) {
  const conversationQuery = useConversationQuery(websiteId, conversationId);
  const messagesQuery = useConversationMessagesQuery(websiteId, conversationId);
  const conversation = conversationQuery.data;
  const messages = messagesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const total = messagesQuery.data?.pages[0]?.meta.total_items ?? 0;

  return (
    <Drawer
      open={conversationId !== null}
      onClose={onClose}
      size="large"
      title={conversation ? conversationTitle(conversation) : 'Conversation'}
      extra={
        conversation ? (
          <Button
            variant="ghost"
            danger
            size="small"
            icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              onDelete(conversation);
            }}
          >
            Delete
          </Button>
        ) : null
      }
    >
      {conversation ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <StatusTag color={conversation.channel === 'widget' ? 'blue' : 'purple'} className="m-0">
            {conversation.channel === 'widget' ? 'Visitor' : 'Playground'}
          </StatusTag>
          {conversation.visitor_id ? (
            <span>
              Visitor <code>{conversation.visitor_id}</code>
            </span>
          ) : null}
          <span>Started {formatDateTime(conversation.created_at)}</span>
        </div>
      ) : null}

      {messagesQuery.isPending ? (
        <Skeleton paragraph={{ rows: 6 }} />
      ) : messagesQuery.isError ? (
        <ErrorState
          title="Couldn't load the messages"
          description={getSafeErrorMessage(messagesQuery.error)}
          onRetry={() => void messagesQuery.refetch()}
        />
      ) : messages.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No messages in this conversation.</p>
      ) : (
        <div className="space-y-4">
          <ol className="space-y-4" aria-label="Messages, oldest first">
            {messages.map((message) => (
              <li key={message.id} className="space-y-1">
                {message.role === 'user' ? (
                  <UserMessage text={message.content} />
                ) : (
                  <AssistantMessage
                    text={message.content}
                    actions={message.actions}
                    sources={message.sources}
                    suggestedQuestions={message.suggested_questions}
                    model={message.model}
                    responseTimeMs={message.response_time_ms}
                  />
                )}
                <p
                  className={`text-[11px] text-[var(--color-text-muted)] ${message.role === 'user' ? 'text-right' : 'pl-10'}`}
                >
                  {formatDateTime(message.created_at)}
                </p>
              </li>
            ))}
          </ol>
          {messagesQuery.hasNextPage ? (
            <div className="text-center">
              <Button
                variant="outline"
                loading={messagesQuery.isFetchingNextPage}
                onClick={() => void messagesQuery.fetchNextPage()}
              >
                Load later messages ({messages.length} of {total})
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
