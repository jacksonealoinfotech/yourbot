import { Switch, type TableColumnsType } from 'antd';
import { Ban, Pencil, RotateCw } from 'lucide-react';

import { DataTable } from '@/components/data-display/DataTable';
import { Button } from '@/components/ui/Button';
import { StatusTag, Tooltip } from '@/components/ui/OverlayAndDisplay';
import type { ApiKey, ApiKeyState } from '@/features/api-keys/types/api-key.types';
import { apiKeyState, maskApiKey } from '@/features/api-keys/utils/api-key.utils';
import type { PaginationMeta } from '@/types';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';

const STATE_META: Record<ApiKeyState, { label: string; color: string }> = {
  active: { label: 'Active', color: 'success' },
  paused: { label: 'Paused', color: 'warning' },
  revoked: { label: 'Revoked', color: 'default' },
};

export interface ApiKeysTableProps {
  keys: ApiKey[];
  pagination: PaginationMeta;
  onPageChange: (page: number, pageSize: number) => void;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  /** Id of the key whose pause/resume is in flight. */
  togglingKeyId: string | null;
  onEdit: (key: ApiKey) => void;
  onToggle: (key: ApiKey, active: boolean) => void;
  onRotate: (key: ApiKey) => void;
  onRevoke: (key: ApiKey) => void;
  emptyAction?: React.ReactNode;
}

export function ApiKeysTable({
  keys,
  pagination,
  onPageChange,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  togglingKeyId,
  onEdit,
  onToggle,
  onRotate,
  onRevoke,
  emptyAction,
}: ApiKeysTableProps) {
  const columns: TableColumnsType<ApiKey> = [
    {
      title: 'Name',
      key: 'name',
      render: (_value, key) => (
        <div className="min-w-0">
          <p className="font-medium text-[var(--color-text-primary)]">{key.name}</p>
          <code className="text-xs text-[var(--color-text-muted)]">{maskApiKey(key)}</code>
        </div>
      ),
    },
    {
      title: 'Allowed websites',
      key: 'allowed_origins',
      render: (_value, key) =>
        key.allowed_origins.length === 0 ? (
          <span className="text-[var(--color-text-secondary)]">Any website</span>
        ) : (
          <ul className="flex max-w-xs flex-wrap gap-1">
            {key.allowed_origins.map((origin) => (
              <li key={origin}>
                <StatusTag className="m-0 font-mono text-[11px]">{origin}</StatusTag>
              </li>
            ))}
          </ul>
        ),
    },
    {
      title: 'Status',
      key: 'status',
      render: (_value, key) => {
        const state = apiKeyState(key);
        return (
          <span title={key.revoked_at ? `Revoked ${formatDateTime(key.revoked_at)}` : undefined}>
            <StatusTag color={STATE_META[state].color}>{STATE_META[state].label}</StatusTag>
          </span>
        );
      },
    },
    {
      title: 'Last used',
      dataIndex: 'last_used_at',
      key: 'last_used_at',
      render: (value: string | null) =>
        value ? <span title={formatDateTime(value)}>{formatRelativeTime(value)}</span> : 'Never',
    },
    {
      title: 'Created',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (value: string) => formatDateTime(value),
    },
    {
      title: <span className="sr-only">Actions</span>,
      key: 'actions',
      align: 'right',
      // Pinned, so the actions stay in view when the table scrolls sideways.
      fixed: 'right',
      render: (_value, key) => {
        const state = apiKeyState(key);
        if (state === 'revoked') {
          return null;
        }
        return (
          <div className="flex items-center justify-end gap-1">
            <Tooltip title={state === 'active' ? 'Pause this key' : 'Resume this key'}>
              <Switch
                size="small"
                checked={state === 'active'}
                loading={togglingKeyId === key.id}
                aria-label={`${state === 'active' ? 'Pause' : 'Resume'} ${key.name}`}
                onChange={(checked) => {
                  onToggle(key, checked);
                }}
              />
            </Tooltip>
            <Button
              variant="ghost"
              size="small"
              aria-label={`Edit ${key.name}`}
              icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                onEdit(key);
              }}
            />
            <Button
              variant="ghost"
              size="small"
              aria-label={`Rotate ${key.name}`}
              icon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                onRotate(key);
              }}
            />
            <Button
              variant="ghost"
              size="small"
              danger
              aria-label={`Revoke ${key.name}`}
              icon={<Ban className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                onRevoke(key);
              }}
            />
          </div>
        );
      },
    },
  ];

  return (
    <DataTable<ApiKey>
      rowKey="id"
      columns={columns}
      dataSource={keys}
      loading={isLoading}
      isError={isError}
      errorMessage={errorMessage}
      onRetry={onRetry}
      pagination={pagination}
      onPageChange={onPageChange}
      emptyTitle="No API keys yet"
      emptyDescription="Create a key to get the snippet that adds the chatbot to your website."
      emptyAction={emptyAction}
    />
  );
}
