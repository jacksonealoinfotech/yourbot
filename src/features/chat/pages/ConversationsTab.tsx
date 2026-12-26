import { Segmented, type TableColumnsType } from 'antd';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { DataTable } from '@/components/data-display/DataTable';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Button } from '@/components/ui/Button';
import { StatusTag } from '@/components/ui/OverlayAndDisplay';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { ConversationThreadDrawer } from '@/features/chat/components/ConversationThreadDrawer';
import {
  useConversationsQuery,
  useDeleteConversationMutation,
} from '@/features/chat/hooks/useConversations';
import type { Conversation, ConversationChannel } from '@/features/chat/types/chat.types';
import { conversationTitle } from '@/features/chat/utils/chat.utils';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

type ChannelFilter = ConversationChannel | 'all';

const CHANNEL_OPTIONS: { label: string; value: ChannelFilter }[] = [
  { label: 'Visitors', value: 'widget' },
  { label: 'Playground', value: 'playground' },
  { label: 'All', value: 'all' },
];

/** The open thread lives in the URL, so it can be linked and survives a reload. */
const CONVERSATION_PARAM = 'conversation';

export function ConversationsTab() {
  const { website } = useWebsiteDetailContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [channel, setChannel] = useState<ChannelFilter>('widget');
  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const [deleting, setDeleting] = useState<Conversation | null>(null);
  const conversationsQuery = useConversationsQuery(website.id, {
    page,
    page_size: pageSize,
    ...(channel === 'all' ? {} : { channel }),
  });
  const deleteMutation = useDeleteConversationMutation(website.id);
  const openId = searchParams.get(CONVERSATION_PARAM);

  const setOpen = (conversationId: string | null) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (conversationId) {
          next.set(CONVERSATION_PARAM, conversationId);
        } else {
          next.delete(CONVERSATION_PARAM);
        }
        return next;
      },
      { replace: conversationId === null },
    );
  };

  const confirmDelete = async () => {
    if (!deleting) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(deleting);
      if (openId === deleting.id) {
        setOpen(null);
      }
      setDeleting(null);
    } catch {
      // The global error toast reports it; the dialog stays open to retry.
    }
  };

  const columns: TableColumnsType<Conversation> = [
    {
      title: 'Conversation',
      key: 'title',
      render: (_value, conversation) => (
        <button
          type="button"
          className="block max-w-full cursor-pointer text-left sm:max-w-64 2xl:max-w-md"
          onClick={() => {
            setOpen(conversation.id);
          }}
        >
          <span className="block truncate font-medium text-[var(--color-text-primary)] hover:text-[var(--color-primary)]">
            {conversationTitle(conversation)}
          </span>
        </button>
      ),
    },
    {
      title: 'Visitor',
      key: 'visitor',
      render: (_value, conversation) =>
        conversation.channel === 'playground' ? (
          <StatusTag color="purple" className="m-0">
            You (playground)
          </StatusTag>
        ) : conversation.visitor_id ? (
          <code className="text-xs">{conversation.visitor_id}</code>
        ) : (
          <span className="text-[var(--color-text-muted)]">Anonymous</span>
        ),
    },
    {
      title: 'Messages',
      dataIndex: 'message_count',
      key: 'message_count',
      align: 'right',
    },
    {
      title: 'Last message',
      dataIndex: 'last_message_at',
      key: 'last_message_at',
      render: (value: string | null) =>
        value ? <span title={formatDateTime(value)}>{formatRelativeTime(value)}</span> : '—',
    },
    {
      title: <span className="sr-only">Actions</span>,
      key: 'actions',
      align: 'right',
      // Pinned, so the action stays in view when the table scrolls sideways.
      fixed: 'right',
      render: (_value, conversation) => (
        <Button
          variant="ghost"
          size="small"
          danger
          aria-label={`Delete ${conversationTitle(conversation)}`}
          icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
          onClick={() => {
            setDeleting(conversation);
          }}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Conversations"
        description={
          channel === 'widget'
            ? 'Chats real visitors had with the widget on your website.'
            : channel === 'playground'
              ? 'Your own tests from the playground.'
              : 'Visitor chats and playground tests.'
        }
        actions={
          <Segmented<ChannelFilter>
            aria-label="Show conversations from"
            options={CHANNEL_OPTIONS}
            value={channel}
            onChange={(value) => {
              setChannel(value);
              setPage(PAGINATION_DEFAULTS.PAGE);
            }}
          />
        }
      />

      <DataTable<Conversation>
        rowKey="id"
        columns={columns}
        dataSource={conversationsQuery.data?.items ?? []}
        loading={conversationsQuery.isPending || conversationsQuery.isPlaceholderData}
        isError={conversationsQuery.isError}
        errorMessage={
          conversationsQuery.isError ? getSafeErrorMessage(conversationsQuery.error) : undefined
        }
        onRetry={() => void conversationsQuery.refetch()}
        pagination={conversationsQuery.data?.meta}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
          setPageSize(nextPageSize);
        }}
        emptyTitle="No conversations yet"
        emptyDescription={
          channel === 'playground'
            ? 'Questions you ask in the playground appear here.'
            : 'Chats appear here once visitors use the widget on your website.'
        }
      />

      <ConversationThreadDrawer
        websiteId={website.id}
        conversationId={openId}
        onClose={() => {
          setOpen(null);
        }}
        onDelete={setDeleting}
      />

      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Delete this conversation?"
        description="The conversation and all its messages are removed. This cannot be undone."
        confirmText="Delete"
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleting(null);
        }}
      />
    </div>
  );
}
