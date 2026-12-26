import { type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';

import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { useApiKeysQuery } from '@/features/api-keys/hooks/useApiKeys';
import type { ApiKeyCreatedResponse } from '@/features/api-keys/types/api-key.types';
import {
  apiKeyState,
  creationBlockedReason,
  lastWidgetUse,
} from '@/features/api-keys/utils/api-key.utils';
import { AppearanceForm } from '@/features/install/components/AppearanceForm';
import { InstallCheck } from '@/features/install/components/InstallCheck';
import { InstallCode } from '@/features/install/components/InstallCode';
import { PlatformGuide } from '@/features/install/components/PlatformGuide';
import { WidgetPreview } from '@/features/install/components/WidgetPreview';
import { useWidgetAppearance } from '@/features/install/hooks/useWidgetAppearance';
import { useStarterQuestionsQuery } from '@/features/websites/hooks/useWebsites';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { Website } from '@/features/websites/types/website.types';
import { getSafeErrorMessage } from '@/utils/error.utils';

function StepTitle({ step, children }: { step: number; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-subtle)] text-xs font-semibold text-[var(--color-primary)]">
        {step}
      </span>
      {children}
    </span>
  );
}

function InstallSteps({ website }: { website: Website }) {
  const { appearance, update } = useWidgetAppearance(website.id);
  const keysQuery = useApiKeysQuery(website.id);
  const startersQuery = useStarterQuestionsQuery(website.id);
  /** Holds a one-time secret: component state only, gone when the owner leaves this page. */
  const [created, setCreated] = useState<ApiKeyCreatedResponse | null>(null);

  const keys = keysQuery.data ?? [];
  // After making a new code, "connected" must mean that this code works, not an older one.
  const checkedKeys = created ? keys.filter((key) => key.id === created.key.id) : keys;
  const createdIsActive = checkedKeys.some((key) => apiKeyState(key) === 'active');
  const current = created && !keysQuery.isPending && createdIsActive ? created : null;

  return (
    <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-5">
        <Card title={<StepTitle step={1}>Make it yours</StepTitle>}>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 2xl:grid-cols-1">
            <div>
              <AppearanceForm
                appearance={appearance}
                websiteName={website.name}
                onChange={update}
              />
              <p className="mt-5 text-xs text-[var(--color-text-muted)]">
                These choices are part of the install code. If you change them after installing,
                paste the new code into your website. Suggested questions and rules update on their
                own; edit them under{' '}
                <Link
                  to={websitePath(website.id, WEBSITE_TABS.BEHAVIOR)}
                  className="font-medium text-[var(--color-primary)] hover:underline"
                >
                  Behavior
                </Link>
                .
              </p>
            </div>
            <div className="2xl:hidden">
              <WidgetPreview
                appearance={appearance}
                websiteName={website.name}
                domain={website.domain}
                starterQuestions={startersQuery.data?.questions ?? []}
              />
            </div>
          </div>
        </Card>

        <Card title={<StepTitle step={2}>Copy your code</StepTitle>}>
          {keysQuery.isPending ? (
            <Skeleton paragraph={{ rows: 3 }} title={false} />
          ) : keysQuery.isError && !keysQuery.data ? (
            <ErrorState
              title="Couldn't load your API keys"
              description={getSafeErrorMessage(keysQuery.error)}
              onRetry={() => void keysQuery.refetch()}
              className="border-0 py-6 shadow-none"
            />
          ) : (
            <InstallCode
              websiteId={website.id}
              appearance={appearance}
              blockedReason={creationBlockedReason(website)}
              hasActiveKey={keys.some((key) => apiKeyState(key) === 'active')}
              created={current}
              onCreated={setCreated}
            />
          )}
        </Card>

        <Card title={<StepTitle step={3}>Paste it into your website</StepTitle>}>
          <PlatformGuide />
        </Card>

        <Card title={<StepTitle step={4}>Check that it works</StepTitle>}>
          <InstallCheck
            rootUrl={website.root_url}
            lastUsedAt={lastWidgetUse(current ? checkedKeys : keys)}
            isChecking={keysQuery.isFetching}
            onCheck={() => void keysQuery.refetch()}
          />
        </Card>
      </div>

      <aside aria-label="Widget preview" className="sticky top-24 hidden 2xl:block">
        <WidgetPreview
          appearance={appearance}
          websiteName={website.name}
          domain={website.domain}
          starterQuestions={startersQuery.data?.questions ?? []}
        />
      </aside>
    </div>
  );
}

export function InstallTab() {
  const { website } = useWebsiteDetailContext();
  return (
    <div className="space-y-5">
      <SectionHeader
        title="Install"
        description="Choose how the chat looks, then add it to your website with one piece of code."
      />
      <InstallSteps key={website.id} website={website} />
    </div>
  );
}
