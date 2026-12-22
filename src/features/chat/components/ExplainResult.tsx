import { Alert } from 'antd';
import { ShieldAlert } from 'lucide-react';

import { ExternalLink } from '@/components/common/ExternalLink';
import { StatusTag, Tooltip } from '@/components/ui/OverlayAndDisplay';
import { AssistantMessage, UserMessage } from '@/features/chat/components/AssistantMessage';
import type {
  ChatTestResponse,
  ChatTestTimings,
  RetrievedChunk,
} from '@/features/chat/types/chat.types';
import { HealthCheckList } from '@/features/chatbot-health/components/HealthCheckList';
import { cn } from '@/lib/utils';
import { formatDuration, formatNumber } from '@/utils/format.utils';
import { safeActionUrl } from '@/utils/sanitize.utils';

export const REDACTED_WARNING =
  "The AI mentioned a link, phone or email that isn't on your website, so it was removed.";

const scoreFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-2', className)} aria-label={title}>
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">{title}</h3>
      {children}
    </section>
  );
}

function ChunkTitle({ chunk }: { chunk: RetrievedChunk }) {
  const title = chunk.title ?? (chunk.kind === 'data' ? 'Database record' : 'Untitled');
  // Database records have no URL; one is never made up for them.
  const href = chunk.url ? safeActionUrl(chunk.url) : null;
  return (
    <span className="block min-w-0">
      {href ? (
        <ExternalLink
          href={href}
          className="break-words text-[var(--color-primary)] hover:underline"
        >
          {title}
        </ExternalLink>
      ) : (
        <span className="break-words">{title}</span>
      )}
    </span>
  );
}

function ChunksTable({ result }: { result: ChatTestResponse }) {
  const { retrieval } = result;
  if (retrieval.chunks.length === 0) {
    return (
      <p className="text-sm text-[var(--color-text-secondary)]">
        Nothing in your website or data matched this question.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
      <table className="min-w-full text-left text-sm">
        <caption className="sr-only">
          Passages found for the question, best match first. Minimum score{' '}
          {scoreFormatter.format(retrieval.min_score)}.
        </caption>
        <thead className="bg-[var(--color-bg-muted)] text-xs">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Ref
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Kind
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Passage
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold whitespace-nowrap">
              Score (min {scoreFormatter.format(retrieval.min_score)})
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Used
            </th>
          </tr>
        </thead>
        <tbody>
          {retrieval.chunks.map((chunk, index) => (
            <tr
              // Chunks have no ID; their order (by score) is fixed in this response.
              key={`${chunk.ref ?? 'none'}-${String(index)}`}
              className={cn(
                'border-t border-[var(--color-border)] align-top',
                !chunk.above_threshold && 'text-[var(--color-text-muted)] opacity-70',
              )}
            >
              <td className="px-3 py-2 font-mono text-xs">{chunk.ref ?? '—'}</td>
              <td className="px-3 py-2 text-xs">{chunk.kind}</td>
              <td className="max-w-md min-w-40 px-3 py-2">
                <ChunkTitle chunk={chunk} />
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-[var(--color-text-muted)]">
                    Excerpt
                  </summary>
                  <p className="mt-1 text-xs break-words whitespace-pre-wrap">{chunk.excerpt}</p>
                </details>
              </td>
              <td className="px-3 py-2 text-right font-mono text-xs whitespace-nowrap">
                {scoreFormatter.format(chunk.score)}
                {chunk.above_threshold ? null : (
                  <span className="block font-sans">Below minimum</span>
                )}
              </td>
              <td className="px-3 py-2">
                <span className="flex flex-wrap gap-1">
                  {chunk.in_context ? <StatusTag color="blue">Sent to AI</StatusTag> : null}
                  {chunk.used_in_answer ? <StatusTag color="green">Cited</StatusTag> : null}
                  {!chunk.in_context && !chunk.used_in_answer ? (
                    <span className="text-xs text-[var(--color-text-muted)]">Not used</span>
                  ) : null}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const TIMING_PARTS: {
  key: keyof Omit<ChatTestTimings, 'total_ms'>;
  label: string;
  color: string;
}[] = [
  { key: 'embedding_ms', label: 'Understanding the question', color: 'var(--color-chart-1)' },
  { key: 'search_ms', label: 'Searching', color: 'var(--color-chart-2)' },
  { key: 'llm_ms', label: 'Writing the answer', color: 'var(--color-chart-3)' },
];

function TimingsBar({ timings }: { timings: ChatTestTimings }) {
  const measured = TIMING_PARTS.reduce((sum, part) => sum + timings[part.key], 0);
  const total = Math.max(timings.total_ms, measured, 1);
  return (
    <figure className="space-y-2">
      <div
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-sm bg-[var(--color-bg-muted)]"
        aria-hidden="true"
      >
        {TIMING_PARTS.map((part) =>
          timings[part.key] > 0 ? (
            <Tooltip key={part.key} title={`${part.label}: ${formatDuration(timings[part.key])}`}>
              <span
                className="h-full first:rounded-l-sm last:rounded-r-sm"
                style={{
                  width: `${String((timings[part.key] / total) * 100)}%`,
                  background: part.color,
                }}
              />
            </Tooltip>
          ) : null,
        )}
      </div>
      <figcaption>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-secondary)]">
          {TIMING_PARTS.map((part) => (
            <li key={part.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: part.color }}
                aria-hidden="true"
              />
              {part.label}: {formatDuration(timings[part.key])}
            </li>
          ))}
          <li className="font-medium text-[var(--color-text-primary)]">
            Total: {formatDuration(timings.total_ms)}
          </li>
        </ul>
      </figcaption>
    </figure>
  );
}

function saidFoundLabel(value: boolean | null): string {
  if (value === null) {
    return 'Not stated';
  }
  return value ? 'Yes' : 'No';
}

/** How one answer was built, in the order an owner debugs it. Every text is plain text. */
export function ExplainResult({
  result,
  websiteId,
}: {
  result: ChatTestResponse;
  websiteId: string;
}) {
  const problems = result.checks.filter((check) => check.status !== 'ok');
  const { model, response } = result;

  return (
    <div className="space-y-6">
      {problems.length > 0 ? (
        <Alert
          type="warning"
          showIcon
          title="Something may affect this answer"
          description={
            <HealthCheckList checks={problems} websiteId={websiteId} label="Problems found" />
          }
        />
      ) : null}

      <Section title="What happened">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--color-text-secondary)]">
          {result.explanation.map((line, index) => (
            // Lines are a fixed walkthrough with no ID.
            <li key={`${String(index)}-${line.slice(0, 24)}`}>{line}</li>
          ))}
        </ol>
      </Section>

      <Section title="Answer a visitor would get">
        <div className="space-y-3 rounded-md bg-[var(--color-bg-muted)] p-4">
          <UserMessage text={result.question} />
          <AssistantMessage
            text={response.answer}
            actions={response.actions}
            sources={response.sources}
            suggestedQuestions={response.suggested_questions}
            suggestionsDisabled
            foundInWebsite={response.metadata.found_in_website}
            cached={response.metadata.cached}
            model={response.metadata.model}
            responseTimeMs={response.metadata.response_time_ms}
          />
        </div>
        {result.public_cached_answer ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            Visitors asking exactly this as their first question currently get a cached answer,
            which may differ from this one until the cache refreshes.
          </p>
        ) : null}
      </Section>

      <Section title="Passages found">
        <p className="text-xs text-[var(--color-text-muted)]">
          The {formatNumber(result.retrieval.top_k)} closest matches. Only passages at or above the
          minimum score can be sent to the AI ({formatNumber(result.retrieval.context_chars)}{' '}
          characters were sent). P = website page, D = database record.
        </p>
        <ChunksTable result={result} />
      </Section>

      <Section title="AI model">
        {model.redacted ? (
          <Alert
            type="warning"
            showIcon
            icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
            title={REDACTED_WARNING}
          />
        ) : null}
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[var(--color-text-muted)]">Model</dt>
            <dd className="break-words">{model.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--color-text-muted)]">Cited</dt>
            <dd className="font-mono text-xs">
              {model.cited_refs.length > 0 ? model.cited_refs.join(', ') : 'Nothing'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--color-text-muted)]">Tokens (prompt / answer)</dt>
            <dd>
              {model.prompt_tokens === null ? '—' : formatNumber(model.prompt_tokens)} /{' '}
              {model.completion_tokens === null ? '—' : formatNumber(model.completion_tokens)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--color-text-muted)]">Said it found the answer</dt>
            <dd>{saidFoundLabel(model.said_found)}</dd>
          </div>
        </dl>
        <details>
          <summary className="cursor-pointer text-xs text-[var(--color-text-muted)]">
            Raw model output
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto rounded-md bg-[var(--color-bg-muted)] p-3 text-xs break-words whitespace-pre-wrap">
            {model.raw_output}
          </pre>
        </details>
      </Section>

      {result.contacts.length > 0 ? (
        <Section title="Contacts the AI could use">
          <ul className="space-y-1 text-sm">
            {result.contacts.map((contact) => (
              <li key={contact.ref}>
                <span className="font-mono text-xs text-[var(--color-text-muted)]">
                  {contact.ref}
                </span>{' '}
                {contact.type}: <span className="break-all">{contact.value}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Time taken">
        <TimingsBar timings={result.timings} />
      </Section>
    </div>
  );
}
