import { Segmented } from 'antd';
import { CircleCheck, EyeOff, MessageSquareReply, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Pagination } from '@/components/data-display/Pagination';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Skeleton, StatusTag } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import {
  useIgnoreQuestionMutation,
  useUnansweredQuestionsQuery,
} from '@/features/training/hooks/useTraining';
import type {
  UnansweredQuestion,
  UnansweredStatus,
} from '@/features/training/types/training.types';
import { cn } from '@/lib/utils';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

const STATUS_OPTIONS: { label: string; value: UnansweredStatus }[] = [
  { label: 'Open', value: 'open' },
  { label: 'Answered', value: 'answered' },
  { label: 'Ignored', value: 'ignored' },
];

const EMPTY: Record<UnansweredStatus, { title: string; description: string }> = {
  open: {
    title: 'Nothing waiting for you',
    description: 'When your chatbot cannot answer a question, it appears here so you can teach it.',
  },
  answered: {
    title: 'No answered questions yet',
    description: 'Questions you answer move here.',
  },
  ignored: { title: 'No ignored questions', description: 'Questions you ignore move here.' },
};

function QuestionItem({
  websiteId,
  item,
  busy,
  onAnswer,
  onIgnore,
}: {
  websiteId: string;
  item: UnansweredQuestion;
  busy: boolean;
  onAnswer: () => void;
  onIgnore: (ignored: boolean) => void;
}) {
  return (
    <li className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium break-words text-[var(--color-text-primary)]">{item.question}</p>
        {item.previous_question ? (
          <p className="mt-1 text-xs break-words text-[var(--color-text-muted)]">
            After asking “{item.previous_question}”
          </p>
        ) : null}
        <p className="mt-2 line-clamp-2 border-l-2 border-[var(--color-border-strong)] pl-3 text-sm break-words text-[var(--color-text-secondary)]">
          {item.bot_reply}
        </p>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-text-muted)]">
          <span>{item.times_asked === 1 ? 'Asked once' : `Asked ${item.times_asked} times`}</span>
          <time dateTime={item.last_asked_at} title={formatDateTime(item.last_asked_at)}>
            {formatRelativeTime(item.last_asked_at)}
          </time>
          {item.channel === 'playground' ? (
            <StatusTag color="purple" className="m-0">
              Playground
            </StatusTag>
          ) : null}
          {item.conversation_id ? (
            <Link
              to={`${websitePath(websiteId, WEBSITE_TABS.CONVERSATIONS)}?conversation=${encodeURIComponent(item.conversation_id)}`}
              className="text-[var(--color-primary)] hover:underline"
            >
              View conversation
            </Link>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {item.status === 'ignored' ? (
          <Button
            variant="outline"
            icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
            disabled={busy}
            aria-label={`Reopen: ${item.question}`}
            onClick={() => {
              onIgnore(false);
            }}
          >
            Reopen
          </Button>
        ) : (
          <>
            {item.status === 'open' ? (
              <Button
                variant="ghost"
                icon={<EyeOff className="h-4 w-4" aria-hidden="true" />}
                disabled={busy}
                aria-label={`Ignore: ${item.question}`}
                onClick={() => {
                  onIgnore(true);
                }}
              >
                Ignore
              </Button>
            ) : null}
            <Button
              variant={item.status === 'open' ? 'primary' : 'outline'}
              icon={<MessageSquareReply className="h-4 w-4" aria-hidden="true" />}
              aria-label={`${item.status === 'open' ? 'Answer' : 'Replace answer'}: ${item.question}`}
              onClick={onAnswer}
            >
              {item.status === 'open' ? 'Answer' : 'Replace answer'}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

export interface UnansweredQuestionsProps {
  websiteId: string;
  onAnswer: (question: UnansweredQuestion) => void;
}

/** Questions the chatbot could not answer, each with a way to teach the answer. */
export function UnansweredQuestions({ websiteId, onAnswer }: UnansweredQuestionsProps) {
  const [status, setStatus] = useState<UnansweredStatus>('open');
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const query = useUnansweredQuestionsQuery(websiteId, { status, page, page_size: pageSize });
  const ignoreMutation = useIgnoreQuestionMutation(websiteId);

  let content: React.ReactNode;
  if (query.isPending) {
    content = (
      <div className="surface p-5">
        <Skeleton paragraph={{ rows: 5 }} />
      </div>
    );
  } else if (query.isError) {
    content = (
      <ErrorState
        title="Couldn't load the questions"
        description={getSafeErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  } else if (query.data.items.length === 0) {
    content = (
      <EmptyState
        {...EMPTY[status]}
        icon={<CircleCheck className="h-5 w-5" aria-hidden="true" />}
      />
    );
  } else {
    content = (
      <div className="surface overflow-hidden">
        <ul
          aria-label="Unanswered questions"
          aria-busy={query.isPlaceholderData}
          className={cn(
            'stagger divide-y divide-[var(--color-border)]',
            query.isPlaceholderData && 'opacity-60',
          )}
        >
          {query.data.items.map((item) => (
            <QuestionItem
              key={item.id}
              websiteId={websiteId}
              item={item}
              busy={ignoreMutation.isPending && ignoreMutation.variables.id === item.id}
              onAnswer={() => {
                onAnswer(item);
              }}
              onIgnore={(ignored) => {
                ignoreMutation.mutate({ id: item.id, ignored });
              }}
            />
          ))}
        </ul>
        <div className="border-t border-[var(--color-border)] px-4">
          <Pagination
            current={query.data.meta.page}
            pageSize={query.data.meta.page_size}
            total={query.data.meta.total_items}
            onChange={(nextPage, nextPageSize) => {
              setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
              setPageSize(nextPageSize);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Segmented<UnansweredStatus>
        aria-label="Show questions that are"
        options={STATUS_OPTIONS}
        value={status}
        onChange={(value) => {
          setStatus(value);
          setPage(PAGINATION_DEFAULTS.PAGE);
        }}
      />
      {content}
    </div>
  );
}
