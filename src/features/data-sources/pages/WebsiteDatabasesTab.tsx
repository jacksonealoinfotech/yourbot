import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { newDataSourcePath } from '@/constants/route.constants';
import { DataSourcesTable } from '@/features/data-sources/components/DataSourcesTable';
import { useDataSourcesQuery } from '@/features/data-sources/hooks/useDataSources';
import { useWebsiteOptions } from '@/features/data-sources/hooks/useWebsiteOptions';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';

/** The data sources linked to this website, on its detail screen. */
export function WebsiteDatabasesTab() {
  const { website } = useWebsiteDetailContext();
  const navigate = useNavigate();
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const query = useDataSourcesQuery({ website_id: website.id, page, page_size: pageSize });
  const { nameOf } = useWebsiteOptions();

  const goToAdd = () => {
    void navigate(newDataSourcePath(website.id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-[var(--color-text-secondary)]">
          Extra business data this chatbot answers from, such as products, prices or stock. Records
          from a database are never shown as links.
        </p>
        <Button
          variant="primary"
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={goToAdd}
        >
          Add data source
        </Button>
      </div>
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
        emptyDescription={`No database is linked to ${website.name} yet. Connect one or upload a backup.`}
      />
    </div>
  );
}
