import { zodResolver } from '@hookform/resolvers/zod';
import { Database } from 'lucide-react';
import { Controller, FormProvider, useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { isRateLimited, RateLimitAlert } from '@/components/feedback/RateLimitAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import {
  ConnectionFields,
  ReadOnlyUserCallout,
  TestConnectionButton,
} from '@/features/data-sources/components/ConnectionForm';
import { SyncIntervalSelect } from '@/features/data-sources/components/SyncIntervalSelect';
import { WebsiteLinkSelect } from '@/features/data-sources/components/WebsiteLinkSelect';
import { useCreateDataSourceMutation } from '@/features/data-sources/hooks/useDataSources';
import {
  type CreateConnectionFormValues,
  createConnectionSchema,
  emptyConnection,
  toConnectionIn,
} from '@/features/data-sources/schemas/data-source.schemas';
import type { ConnectionKind, DataSource } from '@/features/data-sources/types/data-source.types';
import { kindLabel } from '@/features/data-sources/utils/data-source.utils';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

const SERVER_FIELDS = [
  'name',
  'connection.host',
  'connection.port',
  'connection.database',
  'connection.username',
  'connection.password',
  'connection.uri',
] as const;

export interface ConnectDatabaseFormProps {
  kind: ConnectionKind;
  initialWebsiteIds: string[];
  onCreated: (source: DataSource) => void;
  onBack: () => void;
}

/**
 * Step 2a: connection details. The backend tests the connection again on save. The password
 * lives only in this form and is wiped once the source is saved.
 */
export function ConnectDatabaseForm({
  kind,
  initialWebsiteIds,
  onCreated,
  onBack,
}: ConnectDatabaseFormProps) {
  const mutation = useCreateDataSourceMutation();
  const methods = useForm<CreateConnectionFormValues>({
    resolver: zodResolver(createConnectionSchema),
    defaultValues: {
      name: '',
      connection: emptyConnection(kind),
      website_ids: initialWebsiteIds,
      sync_interval_hours: 24,
    },
  });
  const { control, handleSubmit, setError, setValue } = methods;

  const onSubmit = async (values: CreateConnectionFormValues) => {
    try {
      const source = await mutation.mutateAsync({
        name: values.name,
        connection: toConnectionIn(values.connection),
        website_ids: values.website_ids,
        sync_interval_hours: values.sync_interval_hours,
      });
      setValue('connection.password', '');
      setValue('connection.uri', '');
      onCreated(source);
    } catch (error) {
      applyApiFieldErrors(error, setError, SERVER_FIELDS);
    }
  };

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="space-y-5"
        noValidate
      >
        <ReadOnlyUserCallout />

        <FormInput
          control={control}
          name="name"
          label="Name"
          required
          placeholder={`Shop ${kindLabel(kind)}`}
          hint="Only you see it."
        />

        <ConnectionFields kind={kind} />

        <TestConnectionButton />

        <Controller
          control={control}
          name="website_ids"
          render={({ field }) => (
            <WebsiteLinkSelect value={field.value} onChange={field.onChange} />
          )}
        />

        <Controller
          control={control}
          name="sync_interval_hours"
          render={({ field }) => (
            <SyncIntervalSelect value={field.value} onChange={field.onChange} />
          )}
        />

        {mutation.isError ? (
          isRateLimited(mutation.error) ? (
            <RateLimitAlert error={mutation.error} sinceMs={mutation.submittedAt} />
          ) : (
            <ApiErrorAlert error={mutation.error} className="mb-0" />
          )
        ) : null}

        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="outline" onClick={onBack} disabled={mutation.isPending}>
            Back
          </Button>
          <Button
            variant="primary"
            htmlType="submit"
            loading={mutation.isPending}
            icon={<Database className="h-4 w-4" aria-hidden="true" />}
          >
            Connect and choose tables
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
