export interface SuggestedQuestionsProps {
  questions: readonly string[];
  /** Makes the chips clickable (playground); without it they are shown as plain text. */
  onSelect?: (question: string) => void;
  disabled?: boolean;
}

export function SuggestedQuestions({ questions, onSelect, disabled }: SuggestedQuestionsProps) {
  if (questions.length === 0) {
    return null;
  }
  const chip =
    'rounded-full border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3 py-1 text-xs text-[var(--color-text-secondary)]';
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Suggested questions">
      {questions.map((question, index) => (
        <li key={`${question}-${String(index)}`}>
          {onSelect ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onSelect(question);
              }}
              className={`${chip} cursor-pointer transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {question}
            </button>
          ) : (
            <span className={chip}>{question}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
