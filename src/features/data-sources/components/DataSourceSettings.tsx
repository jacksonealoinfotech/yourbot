import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from 'antd';
import { KeyRound } from 'lucide-react';
import { useId, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { z } from 'zod';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { isRateLimited, RateLimitAlert } from '@/components/feedback/RateLimitAlert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import {
  ConnectionFields,
  ReadOnlyUserCallout,
  TestConnectionButton,
  type WithConnection,
} from '@/features/data-sources/components/ConnectionForm';
import { SyncIntervalSelect } from '@/features/data-sources/components/SyncIntervalSelect';
import { WebsiteLinkSelect } from '@/features/data-sources/components/WebsiteLinkSelect';
import { useUpdateDataSourceMutation } from '@/features/data-sources/hooks/useDataSources';
import { useWebsiteOptions } from '@/features/data-sources/hooks/useWebsiteOptions';
import {
  connectionSchema,
  dataSourceNameSchema,
  emptyConnection,
  toConnectionIn,
} from '@/features/data-sources/schemas/data-source.schemas';
import type { ConnectionKind, DataSource } from '@/features/data-sources/types/data-source.types';
import { notify } from '@/services/notification.service';

export function RenameField({ source }: { source: DataSource }) {
  const id = useId();
  const mutation = useUpdateDataSourceMutation(source.id);
  const [name, setName] = useState(source.name);
  const [problem, setProblem] = useState<string | null>(null);
  const unchanged = name.trim() === source.name;

  const save = () => {
    const parsed = dataSourceNameSchema.safeParse(name);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Enter a name');
      return;
    }
    setProblem(null);
    mutation.mutate(
      { name: parsed.data },
      {
        onSuccess: () => {
          notify.success('Name saved');
        },
      },
    );
  };

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-text-primary)]">
        Name
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={name}
          maxLength={255}
          status={problem ? 'error' : undefined}
          aria-invalid={problem !== null}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Button
          variant="outline"
          htmlType="submit"
          loading={mutation.isPending}
          disabled={unchanged}
        >
          Rename
        </Button>
      </div>
      {problem ? (
        <p role="alert" className="text-xs font-medium text-[var(--color-error)]">
          {problem}
        </p>
      ) : null}
      <ApiErrorAlert error={mutation.error} className="mb-0" />
    </form>
  );
}

export function SyncIntervalField({ source }: { source: DataSource }) {
  const mutation = useUpdateDataSourceMutation(source.id);
  return (
    <div className="space-y-2">
      <SyncIntervalSelect
        value={source.sync_interval_hours}
        loading={mutation.isPending}
        disabled={mutation.isPending}
        onChange={(hours) => {
          mutation.mutate(
            { sync_interval_hours: hours },
            {
              onSuccess: () => {
                notify.success('Schedule saved');
              },
            },
          );
        }}
      />
      <ApiErrorAlert error={mutation.error} className="mb-0" />
    </div>
  );
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item) => b.includes(item));
}

/** Linking and unlinking websites. Unlinking takes the data out of that chatbot at once. */
export function LinkedWebsitesField({ source }: { source: DataSource }) {
  const mutation = useUpdateDataSourceMutation(source.id);
  const { nameOf } = useWebsiteOptions();
  const [draft, setDraft] = useState<string[]>(source.website_ids);
  const [confirming, setConfirming] = useState(false);
  const removed = source.website_ids.filter((websiteId) => !draft.includes(websiteId));
  const unchanged = sameSet(draft, source.website_ids);

  const save = () => {
    mutation.mutate(
      { website_ids: draft },
      {
        onSuccess: (updated) => {
          setConfirming(false);
          setDraft(updated.website_ids);
          notify.success('Linked websites saved');
        },
        onError: () => {
          setConfirming(false);
        },
      },
    );
  };

  return (
    <div className="space-y-3">
      <WebsiteLinkSelect value={draft} onChange={setDraft} disabled={mutation.isPending} />
      {removed.length > 0 ? (
        <Alert
          type="warning"
          showIcon
          title="Unlinking removes the data immediately"
          description={`${removed.map(nameOf).join(', ')} will stop answering from this data as soon as you save.`}
        />
      ) : null}
      <ApiErrorAlert error={mutation.error} className="mb-0" />
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={unchanged || mutation.isPending}
          onClick={() => {
            setDraft(source.website_ids);
          }}
        >
          Undo
        </Button>
        <Button
          variant="primary"
          disabled={unchanged}
          loading={mutation.isPending && !confirming}
          onClick={() => {
            if (removed.length > 0) {
              setConfirming(true);
            } else {
              save();
            }
          }}
        >
          Save links
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        danger
        title="Unlink websites?"
        description={`The chatbots of ${removed.map(nameOf).join(', ')} stop answering from "${source.name}" right away. You can link them again later.`}
        confirmText="Unlink"
        loading={mutation.isPending}
        onConfirm={save}
        onCancel={() => {
          setConfirming(false);
        }}
      />
    </div>
  );
}

const credentialsSchema = z.object({ connection: connectionSchema });

function CredentialsForm({
  source,
  kind,
  onDone,
}: {
  source: DataSource;
  kind: ConnectionKind;
  onDone: () => void;
}) {
  const mutation = useUpdateDataSourceMutation(source.id);
  const methods = useForm<WithConnection>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: {
      connection: {
        ...emptyConnection(kind),
        host: source.connection?.host ?? '',
        port: source.connection?.port ?? emptyConnection(kind).port,
        database: source.connection?.database ?? '',
        username: source.connection?.username ?? '',
        ssl: source.connection?.ssl ?? true,
      },
    },
  });

  const onSubmit = async (values: WithConnection) => {
    try {
      await mutation.mutateAsync({ connection: toConnectionIn(values.connection) });
      methods.setValue('connection.password', '');
      methods.setValue('connection.uri', '');
      notify.success('Connection details replaced', 'The data is read again with them.');
      onDone();
    } catch {
      // Shown below the form.
    }
  };

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={(event) => void methods.handleSubmit(onSubmit)(event)}
        className="space-y-4"
        noValidate
      >
        <ReadOnlyUserCallout />
        <ConnectionFields kind={kind} />
        <TestConnectionButton />
        {mutation.isError ? (
          isRateLimited(mutation.error) ? (
            <RateLimitAlert error={mutation.error} sinceMs={mutation.submittedAt} />
          ) : (
            <ApiErrorAlert error={mutation.error} className="mb-0" />
          )
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onDone} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="primary" htmlType="submit" loading={mutation.isPending}>
            Save connection
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

/** New connection details for a database. The old ones are never shown, only `display`. */
export function ReplaceCredentialsButton({
  source,
  kind,
}: {
  source: DataSource;
  kind: ConnectionKind;
}) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="outline"
        icon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
        onClick={() => {
          setOpen(true);
        }}
      >
        Replace connection details
      </Button>
      <Modal
        open={open}
        onCancel={close}
        footer={null}
        title="Replace connection details"
        width={560}
      >
        {open ? <CredentialsForm source={source} kind={kind} onDone={close} /> : null}
      </Modal>
    </>
  );
}
