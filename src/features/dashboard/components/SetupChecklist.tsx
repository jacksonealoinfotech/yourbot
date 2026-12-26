import { ArrowRight, Check, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { websitePath } from '@/constants/route.constants';
import { useSetupSignals } from '@/features/dashboard/hooks/useSetup';
import {
  buildSetupSteps,
  isSetupComplete,
  type SetupStep,
} from '@/features/dashboard/utils/setup.utils';
import type { Website } from '@/features/websites/types/website.types';
import { cn } from '@/lib/utils';

const STATE_LABEL: Record<SetupStep['state'], string> = {
  done: 'Done',
  current: 'Next step',
  upcoming: 'Later',
  problem: 'Needs attention',
};

function StepMarker({ state, number }: { state: SetupStep['state']; number: number }) {
  return (
    <span
      className={cn(
        'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        state === 'done' && 'bg-[var(--color-success)] text-white dark:text-black',
        state === 'current' && 'bg-[#5b5bd6] text-white ring-4 ring-[var(--color-primary-subtle)]',
        state === 'upcoming' &&
          'border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-[var(--color-text-muted)]',
        state === 'problem' && 'bg-[var(--color-error)] text-white dark:text-black',
      )}
    >
      {state === 'done' ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : state === 'problem' ? (
        <TriangleAlert className="h-4 w-4" aria-hidden="true" />
      ) : (
        <span aria-hidden="true">{number}</span>
      )}
      <span className="sr-only">{STATE_LABEL[state]}: </span>
    </span>
  );
}

/** Guides a website from "added" to "live". Hidden once the chatbot is on the website. */
export function SetupChecklist({ website }: { website: Website }) {
  const signals = useSetupSignals(website);
  if (!signals || website.is_suspended || isSetupComplete(signals)) {
    return null;
  }
  const steps = buildSetupSteps(signals);
  const done = steps.filter((step) => step.state === 'done').length;

  return (
    <section aria-labelledby="setup-heading" className="surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="setup-heading" className="text-base font-semibold text-[var(--color-text-primary)]">
          Get your chatbot live
        </h2>
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
          >
            <div
              className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-300"
              style={{ width: `${String((done / steps.length) * 100)}%` }}
            />
          </div>
          <p className="tabular-nums text-xs text-[var(--color-text-muted)]">
            {done} of {steps.length} done
          </p>
        </div>
      </div>

      <ol className="mt-6 grid gap-0 lg:grid-cols-4 lg:gap-6">
        {steps.map((step, index) => {
          const active = step.state === 'current' || step.state === 'problem';
          return (
            <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0 lg:flex-col lg:pb-0">
              {index < steps.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-7 bottom-0 left-[13px] w-0.5 lg:top-[13px] lg:right-[-24px] lg:bottom-auto lg:left-7 lg:h-0.5 lg:w-auto',
                    step.state === 'done'
                      ? 'bg-[var(--color-success)]'
                      : 'bg-[var(--color-border)]',
                  )}
                />
              ) : null}
              <StepMarker state={step.state} number={index + 1} />
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-sm font-medium',
                    step.state === 'upcoming'
                      ? 'text-[var(--color-text-secondary)]'
                      : 'text-[var(--color-text-primary)]',
                  )}
                >
                  {step.title}
                </p>
                <p className="mt-0.5 text-[13px] break-words text-[var(--color-text-muted)]">
                  {step.description}
                </p>
                {active ? (
                  <Link
                    to={websitePath(website.id, step.tab)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#5b5bd6] px-3 py-1.5 text-[13px] font-medium text-white no-underline transition-colors hover:bg-[#4c4cc4] hover:text-white"
                  >
                    {step.action}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
