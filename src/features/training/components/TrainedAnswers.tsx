import { GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Pagination } from '@/components/data-display/Pagination';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Skeleton, StatusTag } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import {
  useDeleteTrainedAnswerMutation,
  useTrainedAnswersQuery,
} from '@/features/training/hooks/useTraining';
import type { TrainedAnswer } from '@/features/training/types/training.types';
import { cn } from '@/lib/utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

export interface TrainedAnswersProps {
  websiteId: string;
  onCreate: () => void;
  onEdit: (answer: TrainedAnswer) => void;
}

/** Answers the owner wrote, used before the website's own content. */
export function TrainedAnswers({ websiteId, onCreate, onEdit }: TrainedAnswersProps) {
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const [deleting, setDeleting] = useState<TrainedAnswer | null>(null);
  const query = useTrainedAnswersQuery(websiteId, { page, page_size: pageSize });
  const deleteMutation = useDeleteTrainedAnswerMutation(websiteId);

  const confirmDelete = async () => {
    if (!deleting) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(deleting.id);
      setDeleting(null);
    } catch {
      // The global error toast reports it; the dialog stays open to retry.
    }
  };

  if (query.isPending) {
    return (
      <div className="surface p-5">
        <Skeleton paragraph={{ rows: 5 }} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        title="Couldn't load your answers"
        description={getSafeErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data.items.length === 0) {
    return (
      <EmptyState
        title="You haven't taught any answers yet"
        description="Write an answer once and your chatbot gives it whenever a visitor asks something similar."
        icon={<GraduationCap className="h-5 w-5" aria-hidden="true" />}
        action={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={onCreate}
          >
            Teach an answer
          </Button>
        }
      />
    );
  }

  return (
    <>
      <div className="surface overflow-hidden">
        <ul
          aria-label="Taught answers"
          className={cn(
            'stagger divide-y divide-[var(--color-border)]',
            query.isPlaceholderData && 'opacity-60',
          )}
        >
          {query.data.items.map((item) => {
            const [first = '', ...others] = item.questions;
            return (
              <li key={item.id} className="flex items-start justify-between gap-4 p-5">
                <div className="min-w-0">
                  <p className="font-medium break-words text-[var(--color-text-primary)]">
                    {first}
                  </p>
                  {others.length > 0 ? (
                    <p className="mt-0.5 text-xs break-words text-[var(--color-text-muted)]">
                      Also: {others.join(' · ')}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm break-words whitespace-pre-wrap text-[var(--color-text-secondary)]">
                    {item.answer}
                  </p>
                  <StatusTag className="mt-3">
                    {item.mode === 'exact' ? 'Sent word for word' : 'Guides the AI'}
                  </StatusTag>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="small"
                    aria-label={`Edit answer: ${first}`}
                    icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => {
                      onEdit(item);
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="small"
                    danger
                    aria-label={`Delete answer: ${first}`}
                    icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => {
                      setDeleting(item);
                    }}
                  />
                </div>
              </li>
            );
          })}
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
      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Delete this answer?"
        description="Your chatbot stops using it from the next message. Visitor questions it answered go back to the open list."
        confirmText="Delete answer"
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleting(null);
        }}
      />
    </>
  );
}
