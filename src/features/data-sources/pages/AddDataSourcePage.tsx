import { Steps } from 'antd';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ErrorState } from '@/components/feedback/ErrorState';
import { PageContainer, PageHeader } from '@/components/layout';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { dataSourcePath, dataSourceTablesPath, ROUTES } from '@/constants/route.constants';
import { ConnectDatabaseForm } from '@/features/data-sources/components/ConnectDatabaseForm';
import { type FormatChoice, FormatPicker } from '@/features/data-sources/components/FormatPicker';
import { UploadForm } from '@/features/data-sources/components/UploadForm';
import { useDataSourceFormatsQuery } from '@/features/data-sources/hooks/useDataSources';
import { kindLabel } from '@/features/data-sources/utils/data-source.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

/**
 * The add wizard: choose a type, connect or upload, then choose tables. A database goes on to
 * the table picker; an upload uses every table at once and opens its detail page.
 */
export function AddDataSourcePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkedWebsite = searchParams.get('website');
  const initialWebsiteIds = linkedWebsite ? [linkedWebsite] : [];
  const [choice, setChoice] = useState<FormatChoice | null>(null);
  const formatsQuery = useDataSourceFormatsQuery();

  const back = () => {
    setChoice(null);
  };

  let body: React.ReactNode;
  if (formatsQuery.isPending) {
    body = <Skeleton paragraph={{ rows: 6 }} />;
  } else if (formatsQuery.isError) {
    body = (
      <ErrorState
        title="Supported formats could not be loaded"
        description={getSafeErrorMessage(formatsQuery.error)}
        onRetry={() => void formatsQuery.refetch()}
      />
    );
  } else if (choice === null) {
    body = <FormatPicker formats={formatsQuery.data} onPick={setChoice} />;
  } else if (choice.type === 'connection') {
    body = (
      <ConnectDatabaseForm
        key={choice.kind}
        kind={choice.kind}
        initialWebsiteIds={initialWebsiteIds}
        onBack={back}
        onCreated={(source) => {
          void navigate(dataSourceTablesPath(source.id), { replace: true });
        }}
      />
    );
  } else {
    body = (
      <UploadForm
        formats={formatsQuery.data}
        initialWebsiteIds={initialWebsiteIds}
        onBack={back}
        onUploaded={(source) => {
          void navigate(dataSourcePath(source.id), { replace: true });
        }}
      />
    );
  }

  const stepTitle =
    choice?.type === 'connection'
      ? `Connect ${kindLabel(choice.kind)}`
      : choice?.type === 'upload'
        ? 'Upload a file'
        : 'Connect or upload';

  return (
    <PageContainer maxWidth="lg">
      <PageHeader
        title="Add a data source"
        subtitle="Give your chatbot business data that isn't on your website."
        breadcrumbs={[{ label: 'Data sources', path: ROUTES.DATA_SOURCES }, { label: 'Add' }]}
      />
      <Steps
        size="small"
        current={choice === null ? 0 : 1}
        className="mb-6"
        items={[{ title: 'Choose a type' }, { title: stepTitle }, { title: 'Choose tables' }]}
      />
      <Card>{body}</Card>
    </PageContainer>
  );
}
