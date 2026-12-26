import { Collapse } from 'antd';
import { CircleCheck, CircleDashed, ExternalLink as ExternalIcon, RefreshCw } from 'lucide-react';

import { ExternalLink } from '@/components/common/ExternalLink';
import { Button } from '@/components/ui/Button';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';

export interface InstallCheckProps {
  rootUrl: string;
  /** When the widget last used the key, from the server; `null` if it never did. */
  lastUsedAt: string | null;
  isChecking: boolean;
  onCheck: () => void;
}

const HELP = [
  'Publish your website and clear its cache, then reload the page.',
  'Check that the code is on the page once, with your own API key in it.',
  'If the API key has allowed websites, your address must match exactly, including https:// and www.',
  'If your website uses a Content Security Policy, allow the domain of the script in script-src and connect-src.',
];

/** Is the chat live? The server notes each time the widget opens with the owner's key. */
export function InstallCheck({ rootUrl, lastUsedAt, isChecking, onCheck }: InstallCheckProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3" aria-live="polite">
        {lastUsedAt ? (
          <CircleCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-success)]"
            aria-hidden="true"
          />
        ) : (
          <CircleDashed
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        )}
        <div className="text-sm">
          <p className="font-medium text-[var(--color-text-primary)]">
            {lastUsedAt ? 'Your chatbot is connected' : 'Waiting for the first chat'}
          </p>
          <p className="mt-0.5 text-[var(--color-text-secondary)]">
            {lastUsedAt ? (
              <>
                Last used{' '}
                <time dateTime={lastUsedAt} title={formatDateTime(lastUsedAt)}>
                  {formatRelativeTime(lastUsedAt)}
                </time>
                .
              </>
            ) : (
              'Open your website, click the chat button, then check here.'
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={lastUsedAt ? 'outline' : 'primary'}
          icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          loading={isChecking}
          onClick={onCheck}
        >
          Check again
        </Button>
        <ExternalLink
          href={rootUrl}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
        >
          Open your website
          <ExternalIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </ExternalLink>
      </div>
      <Collapse
        ghost
        size="small"
        items={[
          {
            key: 'help',
            label: "The chat doesn't show up?",
            children: (
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--color-text-secondary)]">
                {HELP.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ),
          },
        ]}
      />
    </div>
  );
}
