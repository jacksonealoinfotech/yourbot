import { WEBSITE_TABS, type WebsiteTab } from '@/constants/route.constants';
import type { Website } from '@/features/websites/types/website.types';
import { isWebsiteChatReady } from '@/features/websites/utils/website.utils';

export type SetupStepState = 'done' | 'current' | 'upcoming' | 'problem';

export interface SetupStep {
  key: 'added' | 'learned' | 'tested' | 'installed';
  title: string;
  description: string;
  state: SetupStepState;
  tab: WebsiteTab;
  /** Label of the button that opens `tab`. */
  action: string;
}

export interface SetupSignals {
  website: Pick<Website, 'status' | 'domain'>;
  /** The owner has asked something in the playground. */
  tested: boolean;
  hasActiveKey: boolean;
  /** The widget has used an active key, so it runs on a website. */
  installed: boolean;
}

/** The way from a new website to a live chatbot. Every step is read from server data. */
export function buildSetupSteps({
  website,
  tested,
  hasActiveKey,
  installed,
}: SetupSignals): SetupStep[] {
  const ready = isWebsiteChatReady(website);
  const failed = website.status === 'failed';
  const steps: (Omit<SetupStep, 'state'> & { done: boolean })[] = [
    {
      key: 'added',
      title: 'Add your website',
      description: website.domain,
      done: true,
      tab: WEBSITE_TABS.OVERVIEW,
      action: 'View website',
    },
    {
      key: 'learned',
      title: 'Let it read your content',
      description: ready
        ? 'Your chatbot has learned your website.'
        : failed
          ? 'We could not read your website. See what went wrong and try again.'
          : 'We are reading your pages. This usually takes a few minutes.',
      done: ready,
      tab: WEBSITE_TABS.INDEXING,
      action: failed ? 'See the problem' : 'See progress',
    },
    {
      key: 'tested',
      title: 'Try it out',
      description: 'Ask what your visitors would ask, before they do.',
      done: tested,
      tab: WEBSITE_TABS.PLAYGROUND,
      action: 'Open playground',
    },
    {
      key: 'installed',
      title: 'Add it to your website',
      description:
        hasActiveKey && !installed
          ? 'Your code is ready. Paste it into your website, then open the chat there once.'
          : 'Choose the look, then copy one piece of code.',
      done: installed,
      tab: WEBSITE_TABS.INSTALL,
      action: hasActiveKey ? 'Finish installing' : 'Get the code',
    },
  ];
  const current = steps.findIndex((step) => !step.done);
  return steps.map(({ done, ...step }, index) => ({
    ...step,
    state: done
      ? 'done'
      : index !== current
        ? 'upcoming'
        : step.key === 'learned' && failed
          ? 'problem'
          : 'current',
  }));
}

/** Live on a website: nothing left to guide, even if the playground was never used. */
export function isSetupComplete({ website, installed }: SetupSignals): boolean {
  return isWebsiteChatReady(website) && installed;
}
