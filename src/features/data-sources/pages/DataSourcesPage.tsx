import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { ROUTES } from '@/constants/route.constants';
import { DataSourcesTable } from '@/features/data-sources/components/DataSourcesTable';
import { useDataSourcesQuery } from '@/features/data-sources/hooks/useDataSources';
import { useWebsiteOptions } from '@/features/data-sources/hooks/useWebsiteOptions';

export function DataSourcesPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const query = useDataSourcesQuery({ page, page_size: pageSize });
  const { nameOf } = useWebsiteOptions();

  const goToAdd = () => {
    void navigate(ROUTES.DATA_SOURCE_NEW);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Data sources"
        subtitle="Databases and backups your chatbots answer from, alongside your website's pages."
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={goToAdd}
          >
            Add data source
          </Button>
        }
      />
      <DataSourcesTable
        data={query.data}
        isLoading={query.isPending || query.isPlaceholderData}
        error={query.error}
        onRetry={() => void query.refetch()}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        onAddClick={goToAdd}
        websiteName={nameOf}
      />
    </PageContainer>
  );
}
