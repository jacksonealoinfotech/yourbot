import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { ROUTES } from '@/constants/route.constants';
import { WebsitesTable } from '@/features/websites/components/WebsitesTable';
import { useWebsitesQuery } from '@/features/websites/hooks/useWebsites';

export function WebsitesPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const websitesQuery = useWebsitesQuery({ page, page_size: pageSize });

  const goToAdd = () => {
    void navigate(ROUTES.WEBSITE_NEW);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Websites"
        subtitle="Each website gets its own chatbot, trained only on that site's content."
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={goToAdd}
          >
            Add website
          </Button>
        }
      />

      <WebsitesTable
        data={websitesQuery.data}
        isLoading={websitesQuery.isPending || websitesQuery.isPlaceholderData}
        error={websitesQuery.error}
        onRetry={() => void websitesQuery.refetch()}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        onAddClick={goToAdd}
      />
    </PageContainer>
  );
}
