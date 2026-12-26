import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { SectionHeader } from '@/components/layout/SectionHeader';
import { Button } from '@/components/ui/Button';
import {
  TrainedAnswerModal,
  type TrainedAnswerTarget,
} from '@/features/training/components/TrainedAnswerModal';
import { TrainedAnswers } from '@/features/training/components/TrainedAnswers';
import { UnansweredQuestions } from '@/features/training/components/UnansweredQuestions';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { cn } from '@/lib/utils';

type View = 'unanswered' | 'taught';

const VIEWS: { value: View; label: string }[] = [
  { value: 'unanswered', label: 'Unanswered questions' },
  { value: 'taught', label: 'Taught answers' },
];

/** The view lives in the URL, so other screens can link to it. */
const VIEW_PARAM = 'view';

export function TrainingTab() {
  const { website } = useWebsiteDetailContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [target, setTarget] = useState<TrainedAnswerTarget | null>(null);
  const view: View = searchParams.get(VIEW_PARAM) === 'taught' ? 'taught' : 'unanswered';

  const create = () => {
    setTarget({ kind: 'create' });
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Improve answers"
        description="See what your chatbot could not answer and teach it what to say."
        actions={
          <Button
            variant="outline"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={create}
          >
            Teach an answer
          </Button>
        }
      />

      <div className="flex gap-6 border-b border-[var(--color-border)]">
        {VIEWS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={view === item.value}
            onClick={() => {
              setSearchParams(item.value === 'taught' ? { [VIEW_PARAM]: 'taught' } : {}, {
                replace: true,
              });
            }}
            className={cn(
              '-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors duration-150',
              view === item.value
                ? 'border-[var(--color-primary)] text-[var(--color-text-primary)]'
                : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {view === 'taught' ? (
        <TrainedAnswers
          websiteId={website.id}
          onCreate={create}
          onEdit={(answer) => {
            setTarget({ kind: 'edit', answer });
          }}
        />
      ) : (
        <UnansweredQuestions
          websiteId={website.id}
          onAnswer={(question) => {
            setTarget({ kind: 'question', question });
          }}
        />
      )}

      <TrainedAnswerModal
        websiteId={website.id}
        target={target}
        onClose={() => {
          setTarget(null);
        }}
      />
    </div>
  );
}
