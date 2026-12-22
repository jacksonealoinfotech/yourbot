import { Collapse } from 'antd';
import { Ban, ChevronRight, Upload } from 'lucide-react';

import { KindIcon } from '@/features/data-sources/components/KindIcon';
import type {
  ConnectionKind,
  FormatInfo,
  FormatsResponse,
} from '@/features/data-sources/types/data-source.types';
import { formatBytes, isConnectionKind } from '@/features/data-sources/utils/data-source.utils';

export type FormatChoice = { type: 'connection'; kind: ConnectionKind } | { type: 'upload' };

const optionClass =
  'flex w-full items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 text-left transition-colors hover:border-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';

function ConnectionOption({ format, onPick }: { format: FormatInfo; onPick: () => void }) {
  return (
    <li>
      <button type="button" className={optionClass} onClick={onPick}>
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
          <KindIcon kind={format.kind} className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-[var(--color-text-primary)]">{format.title}</span>
          <span className="mt-0.5 block text-sm text-[var(--color-text-secondary)]">
            {format.recommended_for}
          </span>
        </span>
        <ChevronRight className="mt-2 h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Step 1: what the backend can read, straight from `GET /data-sources/formats`. */
export function FormatPicker({
  formats,
  onPick,
}: {
  formats: FormatsResponse;
  onPick: (choice: FormatChoice) => void;
}) {
  const refused = Object.entries(formats.refused);
  const connections = formats.connections.filter((format) => isConnectionKind(format.kind));

  return (
    <div className="space-y-6">
      <section aria-labelledby="formats-connect">
        <h2
          id="formats-connect"
          className="mb-1 text-base font-semibold text-[var(--color-text-primary)]"
        >
          Connect a database
        </h2>
        <p className="mb-3 text-sm text-[var(--color-text-secondary)]">
          The chatbot reads the tables you choose and can re-read them on a schedule.
        </p>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {connections.map((format) => (
            <ConnectionOption
              key={format.kind}
              format={format}
              onPick={() => {
                if (isConnectionKind(format.kind)) {
                  onPick({ type: 'connection', kind: format.kind });
                }
              }}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="formats-upload">
        <h2
          id="formats-upload"
          className="mb-1 text-base font-semibold text-[var(--color-text-primary)]"
        >
          Upload a backup file
        </h2>
        <p className="mb-3 text-sm text-[var(--color-text-secondary)]">
          Up to {formatBytes(formats.max_upload_bytes)}. Every table in the file is used.
        </p>
        <button
          type="button"
          className={optionClass}
          onClick={() => {
            onPick({ type: 'upload' });
          }}
        >
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-[var(--color-text-primary)]">
              Choose a file
            </span>
            <span className="mt-1 block space-y-1">
              {formats.uploads.map((format) => (
                <span
                  key={format.kind}
                  className="block text-sm text-[var(--color-text-secondary)]"
                >
                  <span className="font-medium text-[var(--color-text-primary)]">
                    {format.title}
                  </span>{' '}
                  ({format.extensions.join(', ')}): {format.recommended_for}
                </span>
              ))}
            </span>
          </span>
          <ChevronRight
            className="mt-2 h-4 w-4 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        </button>
      </section>

      {refused.length > 0 ? (
        <Collapse
          size="small"
          items={[
            {
              key: 'refused',
              label: "Files we can't import, and what to export instead",
              children: (
                <ul className="space-y-2 text-sm">
                  {refused.map(([extension, message]) => (
                    <li key={extension} className="flex gap-2">
                      <Ban
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-error)]"
                        aria-hidden="true"
                      />
                      <span>
                        <span className="font-mono font-medium">{extension}</span>:{' '}
                        <span className="text-[var(--color-text-secondary)]">{message}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ),
            },
          ]}
        />
      ) : null}
    </div>
  );
}
