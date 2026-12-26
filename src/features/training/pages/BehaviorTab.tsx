import { Link } from 'react-router-dom';

import { SectionHeader } from '@/components/layout/SectionHeader';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { ChatRulesCard } from '@/features/training/components/ChatRulesCard';
import { StarterQuestionsCard } from '@/features/websites/components/StarterQuestionsCard';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';

export function BehaviorTab() {
  const { website } = useWebsiteDetailContext();

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Behavior"
        description={
          <>
            What visitors see first and how your chatbot replies. Its name, welcome message and
            colors are under{' '}
            <Link
              to={websitePath(website.id, WEBSITE_TABS.INSTALL)}
              className="font-medium text-[var(--color-primary)] hover:underline"
            >
              Install
            </Link>
            .
          </>
        }
      />
      <ChatRulesCard key={`rules-${website.id}`} websiteId={website.id} />
      <StarterQuestionsCard key={`starters-${website.id}`} websiteId={website.id} />
    </div>
  );
}
