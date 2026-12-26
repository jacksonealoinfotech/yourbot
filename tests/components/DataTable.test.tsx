import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DataTable } from '@/components/data-display/DataTable';

import { renderWithProviders } from '../utils/render';

interface Row {
  id: string;
  name: string;
  count: number;
}

const table = (
  <DataTable<Row>
    rowKey="id"
    dataSource={[{ id: 'a', name: 'Alpha', count: 3 }]}
    columns={[
      { title: 'Name', dataIndex: 'name', key: 'name' },
      {
        title: 'Count',
        dataIndex: 'count',
        key: 'count',
        render: (n: number) => `${String(n)} items`,
      },
      {
        title: <span className="sr-only">Actions</span>,
        key: 'actions',
        render: (_value, row) => <button type="button">Delete {row.name}</button>,
      },
    ]}
  />
);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DataTable', () => {
  it('is a table on wide screens', () => {
    renderWithProviders(table);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('shows each record as a card, with its actions, on phones', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query === '(max-width: 639px)',
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    renderWithProviders(table);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const card = screen.getByRole('listitem');
    expect(within(card).getByText('Alpha')).toBeInTheDocument();
    expect(within(card).getByText('Count')).toBeInTheDocument();
    expect(within(card).getByText('3 items')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Delete Alpha' })).toBeInTheDocument();
  });
});
