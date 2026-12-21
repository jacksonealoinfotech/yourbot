import { useNavigate } from 'react-router-dom';

import { PageContainer, PageHeader } from '@/components/layout';
import { Card } from '@/components/ui/Card';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { AddWebsiteForm } from '@/features/websites/components/AddWebsiteForm';

export function AddWebsitePage() {
  const navigate = useNavigate();

  return (
    <PageContainer maxWidth="lg">
      <PageHeader
        title="Add a website"
        subtitle="Your chatbot will answer only from this website's content."
        breadcrumbs={[{ label: 'Websites', path: ROUTES.WEBSITES }, { label: 'Add website' }]}
      />
      <Card>
        <AddWebsiteForm
          onCreated={({ website }) => {
            void navigate(websitePath(website.id, WEBSITE_TABS.INDEXING));
          }}
          onCancel={() => {
            void navigate(ROUTES.WEBSITES);
          }}
        />
      </Card>
    </PageContainer>
  );
}
