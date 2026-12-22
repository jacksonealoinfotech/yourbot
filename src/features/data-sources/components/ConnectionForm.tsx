import { Alert } from 'antd';
import { CircleCheck, PlugZap, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { type Control, useFormContext } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import {
  isRateLimited,
  RateLimitAlert,
  useRateLimitCountdown,
} from '@/components/feedback/RateLimitAlert';
import { FormCheckbox, FormInput, FormNumberInput } from '@/components/forms';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTestConnectionMutation } from '@/features/data-sources/hooks/useDataSources';
import {
  type ConnectionFormValues,
  connectionSchema,
  toConnectionIn,
} from '@/features/data-sources/schemas/data-source.schemas';
import type { ConnectionKind } from '@/features/data-sources/types/data-source.types';

/** Every form that holds connection details keeps them under `connection`. */
export interface WithConnection {
  connection: ConnectionFormValues;
}

/** Masked, never revealed, and never offered to the browser's password manager. */
function PasswordField({ control }: { control: Control<WithConnection> }) {
  return (
    <FormField control={control} name="connection.password" label="Password">
      {({ field, fieldId, hasError, describedBy }) => (
        <Input
          id={fieldId}
          type="password"
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
          name={field.name}
          autoComplete="new-password"
          spellCheck={false}
          status={hasError ? 'error' : undefined}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          size="large"
        />
      )}
    </FormField>
  );
}

export function ReadOnlyUserCallout() {
  return (
    <Alert
      type="info"
      showIcon
      icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
      title="Connect with a read-only database user"
      description="The chatbot only reads. A user that can't write keeps your data safe even if the password leaks. Columns that look like secrets (passwords, tokens, card numbers) are never read."
    />
  );
}

/** Host, port, database and login for SQL engines; a connection string for MongoDB. */
export function ConnectionFields({ kind }: { kind: ConnectionKind }) {
  const { control } = useFormContext<WithConnection>();

  if (kind === 'mongodb') {
    return (
      <div className="grid grid-cols-1 gap-4">
        <FormInput
          control={control}
          name="connection.uri"
          label="Connection string"
          type="password"
          required
          autoComplete="off"
          placeholder="mongodb+srv://reader:…@cluster.example.net/shop"
          hint="mongodb:// or mongodb+srv://, including the username and password. It is hidden after you save."
        />
        <FormInput
          control={control}
          name="connection.database"
          label="Database (optional)"
          placeholder="Uses the database in the connection string"
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem]">
      <FormInput
        control={control}
        name="connection.host"
        label="Host"
        required
        placeholder="db.example.com"
        autoComplete="off"
      />
      <FormNumberInput
        control={control}
        name="connection.port"
        label="Port"
        required
        min={1}
        max={65535}
      />
      <FormInput
        control={control}
        name="connection.database"
        label="Database"
        required
        className="sm:col-span-2"
        autoComplete="off"
      />
      <FormInput
        control={control}
        name="connection.username"
        label="Username"
        required
        autoComplete="off"
        className="sm:col-span-2"
      />
      <div className="sm:col-span-2">
        <PasswordField control={control} />
      </div>
      <FormCheckbox control={control} name="connection.ssl" className="sm:col-span-2">
        Use SSL (recommended; turn off only if your server doesn&apos;t support it)
      </FormCheckbox>
    </div>
  );
}

/** Tries the details without saving them and says how many tables were found. */
export function TestConnectionButton() {
  const { trigger, getValues, subscribe } = useFormContext<WithConnection>();
  const mutation = useTestConnectionMutation();
  const secondsLeft = useRateLimitCountdown(mutation.error, mutation.submittedAt);
  const { reset } = mutation;

  // A result only describes the details it was run with: editing them clears it.
  useEffect(
    () =>
      subscribe({
        name: 'connection',
        formState: { values: true },
        callback: ({ type }) => {
          if (type === 'change') {
            reset();
          }
        },
      }),
    [subscribe, reset],
  );

  const run = async () => {
    if (!(await trigger('connection'))) {
      return;
    }
    const parsed = connectionSchema.safeParse(getValues('connection'));
    if (parsed.success) {
      mutation.mutate(toConnectionIn(parsed.data));
    }
  };

  const result = mutation.data;

  return (
    <div className="space-y-3">
      <Button
        variant="outline"
        icon={<PlugZap className="h-4 w-4" aria-hidden="true" />}
        loading={mutation.isPending}
        disabled={secondsLeft > 0}
        onClick={() => void run()}
      >
        Test connection
      </Button>
      <div aria-live="polite">
        {result ? (
          <Alert
            type={result.ok ? 'success' : 'error'}
            showIcon
            icon={result.ok ? <CircleCheck className="h-4 w-4" aria-hidden="true" /> : undefined}
            title={result.message}
            description={
              result.ok
                ? `${String(result.dataset_count)} ${result.dataset_count === 1 ? 'table or collection' : 'tables or collections'} found.`
                : undefined
            }
          />
        ) : null}
        {mutation.isError ? (
          isRateLimited(mutation.error) ? (
            <RateLimitAlert error={mutation.error} sinceMs={mutation.submittedAt} />
          ) : (
            <ApiErrorAlert error={mutation.error} className="mb-0" />
          )
        ) : null}
      </div>
    </div>
  );
}
