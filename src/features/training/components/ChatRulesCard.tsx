import { Plus, X } from 'lucide-react';
import { type SyntheticEvent, useId, useState } from 'react';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { Checkbox } from '@/components/ui/SelectionControls';
import {
  useChatRulesQuery,
  useUpdateChatRulesMutation,
} from '@/features/training/hooks/useTraining';
import { TRAINING_LIMITS } from '@/features/training/schemas/training.schemas';
import type { ChatRules } from '@/features/training/types/training.types';
import type { ContactType } from '@/features/websites/types/website.types';
import { getSafeErrorMessage } from '@/utils/error.utils';

const CONTACT_OPTIONS: { value: ContactType; label: string }[] = [
  { value: 'phone', label: 'Phone numbers' },
  { value: 'email', label: 'Email addresses' },
  { value: 'whatsapp', label: 'WhatsApp numbers' },
];

function isSame(a: ChatRules, b: ChatRules): boolean {
  return (
    a.rules.length === b.rules.length &&
    a.rules.every((rule, index) => rule === b.rules[index]) &&
    a.hidden_contacts.length === b.hidden_contacts.length &&
    a.hidden_contacts.every((contact) => b.hidden_contacts.includes(contact))
  );
}

function ChatRulesForm({ websiteId, saved }: { websiteId: string; saved: ChatRules }) {
  const mutation = useUpdateChatRulesMutation(websiteId);
  /** Unsaved edits; `null` follows the saved rules, including later refetches. */
  const [draft, setDraft] = useState<ChatRules | null>(null);
  const contactsId = useId();
  const current = draft ?? saved;
  const isDirty = draft !== null && !isSame(draft, saved);
  const isBusy = mutation.isPending;

  const onSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await mutation.mutateAsync({
        // An empty row is not a rule.
        rules: current.rules.map((rule) => rule.trim()).filter(Boolean),
        hidden_contacts: current.hidden_contacts,
      });
      setDraft(null);
    } catch {
      // Shown inline from the mutation state; the edits are kept to retry.
    }
  };

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-6">
      {mutation.isError ? <ApiErrorAlert error={mutation.error} className="mb-0" /> : null}

      <div className="space-y-3">
        <p className="text-sm text-[var(--color-text-secondary)]">
          Tell your chatbot in plain language how to reply and what to avoid.
        </p>
        {current.rules.length > 0 ? (
          <ol className="space-y-2" aria-label="Rules">
            {current.rules.map((rule, index) => (
              // Rules have no id, and every field is controlled, so the position is a safe key.
              // oxlint-disable-next-line react/no-array-index-key
              <li key={index} className="flex items-start gap-2">
                <Textarea
                  aria-label={`Rule ${String(index + 1)}`}
                  value={rule}
                  autoSize={{ minRows: 1, maxRows: 5 }}
                  maxLength={TRAINING_LIMITS.RULE}
                  disabled={isBusy}
                  placeholder="Do not talk about payment details"
                  onChange={(event) => {
                    setDraft({ ...current, rules: current.rules.with(index, event.target.value) });
                  }}
                />
                <Button
                  variant="ghost"
                  aria-label={`Remove rule ${String(index + 1)}`}
                  icon={<X className="h-4 w-4" aria-hidden="true" />}
                  disabled={isBusy}
                  onClick={() => {
                    setDraft({
                      ...current,
                      rules: current.rules.filter((_, position) => position !== index),
                    });
                  }}
                />
              </li>
            ))}
          </ol>
        ) : null}
        <Button
          variant="outline"
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          disabled={isBusy || current.rules.length >= TRAINING_LIMITS.RULES}
          onClick={() => {
            setDraft({ ...current, rules: [...current.rules, ''] });
          }}
        >
          Add rule
        </Button>
      </div>

      <fieldset className="space-y-3" aria-describedby={contactsId}>
        <legend className="text-sm font-medium text-[var(--color-text-primary)]">
          Never share these contact details
        </legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {CONTACT_OPTIONS.map(({ value, label }) => (
            <Checkbox
              key={value}
              checked={current.hidden_contacts.includes(value)}
              disabled={isBusy}
              onChange={(event) => {
                setDraft({
                  ...current,
                  hidden_contacts: event.target.checked
                    ? [...current.hidden_contacts, value]
                    : current.hidden_contacts.filter((contact) => contact !== value),
                });
              }}
            >
              {label}
            </Checkbox>
          ))}
        </div>
        <p id={contactsId} className="text-xs text-[var(--color-text-muted)]">
          Removed before the AI sees them. If your phone and WhatsApp use the same number, hide
          both.
        </p>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          disabled={isBusy || !isDirty}
          onClick={() => {
            setDraft(null);
            mutation.reset();
          }}
        >
          Discard changes
        </Button>
        <Button variant="primary" htmlType="submit" loading={isBusy} disabled={!isDirty}>
          Save rules
        </Button>
      </div>
    </form>
  );
}

/** How the chatbot replies, and which contact details it must keep to itself. */
export function ChatRulesCard({ websiteId }: { websiteId: string }) {
  const query = useChatRulesQuery(websiteId);

  let content: React.ReactNode;
  if (query.data) {
    content = <ChatRulesForm websiteId={websiteId} saved={query.data} />;
  } else if (query.isError) {
    content = (
      <ErrorState
        title="Couldn't load the rules"
        description={getSafeErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
        className="border-0 py-6 shadow-none"
      />
    );
  } else {
    content = <Skeleton paragraph={{ rows: 4 }} title={false} />;
  }

  return <Card title="Rules">{content}</Card>;
}
