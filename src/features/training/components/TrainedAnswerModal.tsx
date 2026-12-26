import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormField, FormTextarea } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import {
  useAnswerQuestionMutation,
  useSaveTrainedAnswerMutation,
} from '@/features/training/hooks/useTraining';
import {
  parseQuestions,
  type TrainedAnswerFormValues,
  trainedAnswerSchema,
} from '@/features/training/schemas/training.schemas';
import type {
  TrainedAnswer,
  TrainedAnswerMode,
  UnansweredQuestion,
} from '@/features/training/types/training.types';
import { cn } from '@/lib/utils';

/** What the window is for: a visitor's question, a new answer, or an existing one. */
export type TrainedAnswerTarget =
  | { kind: 'question'; question: UnansweredQuestion }
  | { kind: 'create' }
  | { kind: 'edit'; answer: TrainedAnswer };

export interface TrainedAnswerModalProps {
  websiteId: string;
  target: TrainedAnswerTarget | null;
  onClose: () => void;
}

const TITLES: Record<TrainedAnswerTarget['kind'], string> = {
  question: 'Answer this question',
  create: 'Teach an answer',
  edit: 'Edit answer',
};

const MODES: { value: TrainedAnswerMode; label: string; description: string }[] = [
  {
    value: 'exact',
    label: 'Send word for word',
    description: 'Visitors get exactly what you write.',
  },
  {
    value: 'guide',
    label: 'Guide the AI',
    description: 'The AI writes the reply, following your instructions.',
  },
];

export function TrainedAnswerModal({ websiteId, target, onClose }: TrainedAnswerModalProps) {
  return (
    <Modal
      open={target !== null}
      title={target ? TITLES[target.kind] : undefined}
      onCancel={onClose}
      footer={null}
      width={600}
      destroyOnHidden
    >
      {target ? (
        <TrainedAnswerForm websiteId={websiteId} target={target} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

function TrainedAnswerForm({
  websiteId,
  target,
  onClose,
}: {
  websiteId: string;
  target: TrainedAnswerTarget;
  onClose: () => void;
}) {
  const answerMutation = useAnswerQuestionMutation(websiteId);
  const saveMutation = useSaveTrainedAnswerMutation(websiteId);
  const isQuestion = target.kind === 'question';
  const mutation = isQuestion ? answerMutation : saveMutation;

  const { control, handleSubmit } = useForm<TrainedAnswerFormValues>({
    resolver: zodResolver(trainedAnswerSchema(!isQuestion)),
    defaultValues:
      target.kind === 'edit'
        ? {
            questions: target.answer.questions.join('\n'),
            answer: target.answer.answer,
            mode: target.answer.mode,
          }
        : { questions: '', answer: '', mode: 'exact' },
  });

  const onSubmit = async (values: TrainedAnswerFormValues) => {
    const { answer, mode } = values;
    const questions = parseQuestions(values.questions);
    try {
      if (target.kind === 'question') {
        await answerMutation.mutateAsync({
          id: target.question.id,
          payload: { answer, mode, similar_questions: questions },
        });
      } else {
        await saveMutation.mutateAsync({
          id: target.kind === 'edit' ? target.answer.id : undefined,
          payload: { questions, answer, mode },
        });
      }
      onClose();
    } catch {
      // Shown inline from the mutation state; the text is kept to retry.
    }
  };

  const isBusy = mutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5 pt-1">
      {mutation.isError ? <ApiErrorAlert error={mutation.error} className="mb-0" /> : null}

      {isQuestion ? (
        <blockquote className="m-0 rounded-lg bg-[var(--color-bg-muted)] px-4 py-3">
          <p className="text-xs text-[var(--color-text-muted)]">A visitor asked</p>
          <p className="mt-0.5 font-medium break-words text-[var(--color-text-primary)]">
            {target.question.question}
          </p>
        </blockquote>
      ) : (
        <FormTextarea
          control={control}
          name="questions"
          label="Questions"
          hint="One per line. Similar wording matches too."
          placeholder={'Do you have a loyalty program?\nCan I earn points?'}
          rows={3}
          required
          disabled={isBusy}
        />
      )}

      <FormField control={control} name="mode" label="How should the chatbot use it?">
        {({ field, fieldId }) => (
          <div
            id={fieldId}
            role="radiogroup"
            aria-label="How should the chatbot use it?"
            className="grid gap-3 sm:grid-cols-2"
          >
            {MODES.map((mode) => (
              // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- text comes from MODES
              <label
                key={mode.value}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--color-primary)]',
                  field.value === mode.value
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-subtle)]'
                    : 'border-[var(--color-border-strong)] hover:border-[var(--color-text-muted)]',
                )}
              >
                <input
                  type="radio"
                  name={field.name}
                  value={mode.value}
                  checked={field.value === mode.value}
                  disabled={isBusy}
                  onChange={() => {
                    field.onChange(mode.value);
                  }}
                  className="mt-1 accent-[var(--color-primary)] outline-none"
                />
                <span>
                  <span className="block text-sm font-medium text-[var(--color-text-primary)]">
                    {mode.label}
                  </span>
                  <span className="block text-xs text-[var(--color-text-secondary)]">
                    {mode.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
      </FormField>

      <FormTextarea
        control={control}
        name="answer"
        label="Answer"
        placeholder="Yes. Every tenth bag is free."
        rows={4}
        required
        disabled={isBusy}
      />

      {isQuestion ? (
        <FormTextarea
          control={control}
          name="questions"
          label="Other ways to ask it"
          hint="Optional. One per line."
          rows={2}
          disabled={isBusy}
        />
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isBusy}>
          Cancel
        </Button>
        <Button variant="primary" htmlType="submit" loading={isBusy}>
          Save answer
        </Button>
      </div>
    </form>
  );
}
