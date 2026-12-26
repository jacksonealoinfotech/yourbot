import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { type SyntheticEvent, useId, useState } from 'react';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  useStarterQuestionsQuery,
  useUpdateStarterQuestionsMutation,
} from '@/features/websites/hooks/useWebsites';
import type { StarterQuestions } from '@/features/websites/types/website.types';
import { getSafeErrorMessage } from '@/utils/error.utils';

/** Limits enforced by the backend `StarterQuestionsUpdate` schema. */
const MAX_QUESTIONS = 4;
const MAX_QUESTION_LENGTH = 120;

const isSameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((question, index) => question === b[index]);

function StarterQuestionsForm({
  websiteId,
  saved,
}: {
  websiteId: string;
  saved: StarterQuestions;
}) {
  const mutation = useUpdateStarterQuestionsMutation(websiteId);
  /** The owner's unsaved edits; `null` follows the saved list, including later refetches. */
  const [draft, setDraft] = useState<string[] | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const baseId = useId();

  const questions = draft ?? saved.questions;
  const isDirty = draft !== null && !isSameList(draft, saved.questions);
  const isBusy = mutation.isPending;

  const discard = () => {
    setDraft(null);
    setShowErrors(false);
    mutation.reset();
  };

  const move = (from: number, to: number) => {
    const next = [...questions];
    next.splice(to, 0, ...next.splice(from, 1));
    setDraft(next);
  };

  const save = async (next: string[] | null) => {
    try {
      await mutation.mutateAsync({ questions: next });
      setDraft(null);
      setShowErrors(false);
    } catch {
      // Shown inline from the mutation state; the edits are kept to retry.
    }
  };

  const onSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = questions.map((question) => question.trim());
    if (trimmed.some((question) => question.length === 0)) {
      setShowErrors(true);
      return;
    }
    void save(trimmed);
  };

  const restoreDefaults = async () => {
    await save(null);
    setConfirmOpen(false);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {mutation.isError ? <ApiErrorAlert error={mutation.error} className="mb-0" /> : null}

      <p className="text-sm text-[var(--color-text-secondary)]">
        Buttons visitors can click when the chat opens. Add up to {MAX_QUESTIONS}; they appear in
        this order.
        {saved.is_default ? ' You are using the default questions.' : null}
      </p>

      {questions.length === 0 ? (
        <p className="rounded-md bg-[var(--color-bg-muted)] px-4 py-6 text-center text-sm text-[var(--color-text-muted)]">
          No starter questions. The chat opens without any question buttons.
        </p>
      ) : (
        <ol className="space-y-3" aria-label="Starter questions">
          {questions.map((question, index) => {
            const label = `Question ${String(index + 1)}`;
            const errorId = `${baseId}-error-${String(index)}`;
            const hasError = showErrors && question.trim().length === 0;
            return (
              <li key={`${baseId}-${String(index)}`}>
                <div className="flex items-center gap-1">
                  <Input
                    className="min-w-0 flex-1"
                    aria-label={label}
                    aria-invalid={hasError}
                    aria-describedby={hasError ? errorId : undefined}
                    status={hasError ? 'error' : undefined}
                    value={question}
                    onChange={(event) => {
                      setDraft(questions.with(index, event.target.value));
                    }}
                    placeholder="What do you charge?"
                    maxLength={MAX_QUESTION_LENGTH}
                    showCount
                    disabled={isBusy}
                    size="large"
                  />
                  <Button
                    variant="ghost"
                    aria-label={`Move ${label.toLowerCase()} up`}
                    icon={<ArrowUp className="h-4 w-4" aria-hidden="true" />}
                    disabled={isBusy || index === 0}
                    onClick={() => {
                      move(index, index - 1);
                    }}
                  />
                  <Button
                    variant="ghost"
                    aria-label={`Move ${label.toLowerCase()} down`}
                    icon={<ArrowDown className="h-4 w-4" aria-hidden="true" />}
                    disabled={isBusy || index === questions.length - 1}
                    onClick={() => {
                      move(index, index + 1);
                    }}
                  />
                  <Button
                    variant="ghost"
                    aria-label={`Remove ${label.toLowerCase()}`}
                    icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                    disabled={isBusy}
                    onClick={() => {
                      setDraft(questions.filter((_, position) => position !== index));
                    }}
                  />
                </div>
                {hasError ? (
                  <p
                    id={errorId}
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-[var(--color-error)]"
                  >
                    Write a question or remove this row.
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          disabled={isBusy || questions.length >= MAX_QUESTIONS}
          onClick={() => {
            setDraft([...questions, '']);
            setShowErrors(false);
          }}
        >
          Add question
        </Button>
        {saved.is_default ? null : (
          <Button
            variant="ghost"
            icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
            disabled={isBusy}
            onClick={() => {
              setConfirmOpen(true);
            }}
          >
            Restore defaults
          </Button>
        )}
      </div>

      <p className="text-xs text-[var(--color-text-muted)]">
        Remove every question to show none. Visitors see changes the next time the chat loads.
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" disabled={isBusy || !isDirty} onClick={discard}>
          Discard changes
        </Button>
        <Button variant="primary" htmlType="submit" loading={isBusy} disabled={!isDirty}>
          Save questions
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Restore the default questions?"
        description="Your own starter questions are replaced by the defaults."
        confirmText="Restore defaults"
        loading={isBusy}
        onConfirm={restoreDefaults}
        onCancel={() => {
          setConfirmOpen(false);
        }}
      />
    </form>
  );
}

/** Lets the owner choose the question buttons visitors see when the chat opens. */
export function StarterQuestionsCard({ websiteId }: { websiteId: string }) {
  const query = useStarterQuestionsQuery(websiteId);

  let content: React.ReactNode;
  if (query.data) {
    content = <StarterQuestionsForm websiteId={websiteId} saved={query.data} />;
  } else if (query.isError) {
    content = (
      <ErrorState
        title="Could not load the starter questions"
        description={getSafeErrorMessage(query.error)}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  } else {
    content = <LoadingSpinner />;
  }

  return <Card title="Starter questions">{content}</Card>;
}
