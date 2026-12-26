import type { TableColumnsType } from 'antd';
import { useState } from 'react';

import { ExternalLink } from '@/components/common/ExternalLink';
import { DataTable } from '@/components/data-display/DataTable';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { useWebsiteContactsQuery } from '@/features/websites/hooks/useWebsites';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { ContactType, WebsiteContact } from '@/features/websites/types/website.types';
import { getSafeErrorMessage } from '@/utils/error.utils';
import { paginateLocally } from '@/utils/pagination.utils';

const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  phone: 'Phone',
  email: 'Email',
  whatsapp: 'WhatsApp',
};

const columns: TableColumnsType<WebsiteContact> = [
  {
    title: 'Type',
    dataIndex: 'contact_type',
    key: 'contact_type',
    render: (value: ContactType) => <StatusTag>{CONTACT_TYPE_LABELS[value]}</StatusTag>,
  },
  {
    title: 'Contact',
    dataIndex: 'value',
    key: 'value',
    render: (value: string) => <span className="font-medium break-all">{value}</span>,
  },
  {
    title: 'Label',
    dataIndex: 'label',
    key: 'label',
    render: (value: string | null) => value ?? '—',
  },
  {
    title: 'Found on',
    dataIndex: 'source_url',
    key: 'source_url',
    render: (value: string) => (
      <ExternalLink
        href={value}
        className="block max-w-xs truncate text-[var(--color-text-secondary)] hover:underline"
      >
        {value}
      </ExternalLink>
    ),
  },
];

export function WebsiteContactsTab() {
  const { website } = useWebsiteDetailContext();
  const contactsQuery = useWebsiteContactsQuery(website.id);
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const contacts = paginateLocally(contactsQuery.data ?? [], page, pageSize);

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Contacts"
        description="These are the only contact details your chatbot will ever offer. They were found on your website while it was crawled. To change them, update your website and refresh it."
      />
      <DataTable<WebsiteContact>
        rowKey="id"
        columns={columns}
        dataSource={contacts.items}
        loading={contactsQuery.isPending}
        isError={contactsQuery.isError}
        errorMessage={contactsQuery.isError ? getSafeErrorMessage(contactsQuery.error) : undefined}
        onRetry={() => void contactsQuery.refetch()}
        pagination={contacts.meta}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        emptyTitle="No contact details found"
        emptyDescription="Without them, the chatbot never suggests a phone number, email or WhatsApp contact."
      />
    </div>
  );
}
