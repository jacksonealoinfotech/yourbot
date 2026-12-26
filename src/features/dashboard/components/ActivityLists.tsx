import { ArrowRight, CircleCheck, MessagesSquare } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { useConversationsQuery } from '@/features/chat/hooks/useConversations';
import { conversationTitle } from '@/features/chat/utils/chat.utils';
import { useUnansweredQuestionsQuery } from '@/features/training/hooks/useTraining';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { formatNumber } from '@/utils/format.utils';

const LIST_SIZE = 5;

interface Row {
  id: string;
  to: string;
  title: string;
  detail: string;
  at: string | null;
}

function ListCard({
  title,
  allTo,
  allLabel,
  rows,
  error,
  onRetry,
  empty,
}: {
  title: string;
  allTo: string;
  allLabel: string;
  rows: Row[] | undefined;
  error: unknown;
  onRetry: () => void;
  empty: { icon: ReactNode; text: string };
}) {
  let content: ReactNode;
  if (rows && rows.length > 0) {
    content = (
      <ul className="divide-y divide-[var(--color-border)]">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              to={row.to}
              className="flex items-center gap-4 px-5 py-3 no-underline transition-colors hover:bg-[var(--color-bg-muted)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-[var(--color-text-primary)]">
                  {row.title}
                </span>
                <span className="block text-xs text-[var(--color-text-muted)]">{row.detail}</span>
              </span>
              {row.at ? (
                <time
                  dateTime={row.at}
                  title={formatDateTime(row.at)}
                  className="shrink-0 text-xs text-[var(--color-text-muted)]"
                >
                  {formatRelativeTime(row.at)}
                </time>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    );
  } else if (rows) {
    content = (
      <div className="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-[var(--color-text-muted)]">
        {empty.icon}
        <p className="max-w-64">{empty.text}</p>
      </div>
    );
  } else if (error) {
    content = (
      <div className="px-5 py-8 text-center text-sm text-[var(--color-text-secondary)]">
        <p>{getSafeErrorMessage(error)}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 cursor-pointer font-medium text-[var(--color-primary)] hover:underline"
        >
          Try again
        </button>
      </div>
    );
  } else {
    content = (
      <div className="p-5">
        <Skeleton paragraph={{ rows: 4 }} title={false} />
      </div>
    );
  }

  return (
    <Card
      title={title}
      padded={false}
      className="h-full"
      extra={
        <Link
          to={allTo}
          aria-label={allLabel}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-primary)] hover:underline"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      }
    >
      {content}
    </Card>
  );
}

export function RecentConversations({ websiteId }: { websiteId: string }) {
  const query = useConversationsQuery(websiteId, {
    page: 1,
    page_size: LIST_SIZE,
    channel: 'widget',
  });
  const base = websitePath(websiteId, WEBSITE_TABS.CONVERSATIONS);
  return (
    <ListCard
      title="Recent conversations"
      allTo={base}
      allLabel="View all conversations"
      rows={query.data?.items.map((conversation) => ({
        id: conversation.id,
        to: `${base}?conversation=${encodeURIComponent(conversation.id)}`,
        title: conversationTitle(conversation),
        detail: `${formatNumber(conversation.message_count)} ${conversation.message_count === 1 ? 'message' : 'messages'}`,
        at: conversation.last_message_at,
      }))}
      error={query.error}
      onRetry={() => void query.refetch()}
      empty={{
        icon: <MessagesSquare className="h-6 w-6" aria-hidden="true" />,
        text: 'Chats appear here once visitors use the chat on your website.',
      }}
    />
  );
}

export function QuestionsToAnswer({ websiteId }: { websiteId: string }) {
  const query = useUnansweredQuestionsQuery(websiteId, {
    page: 1,
    page_size: LIST_SIZE,
    status: 'open',
  });
  const base = websitePath(websiteId, WEBSITE_TABS.TRAINING);
  return (
    <ListCard
      title="Questions it could not answer"
      allTo={base}
      allLabel="View all unanswered questions"
      rows={query.data?.items.map((item) => ({
        id: item.id,
        to: base,
        title: item.question,
        detail:
          item.times_asked === 1 ? 'Asked once' : `Asked ${formatNumber(item.times_asked)} times`,
        at: item.last_asked_at,
      }))}
      error={query.error}
      onRetry={() => void query.refetch()}
      empty={{
        icon: <CircleCheck className="h-6 w-6" aria-hidden="true" />,
        text: 'Nothing waiting. Questions your chatbot misses appear here.',
      }}
    />
  );
}
