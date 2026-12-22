import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import {
  dataSourceKeys,
  removeDataSource,
  writeDataSource,
} from '@/features/data-sources/hooks/dataSourceCache';
import { toConnectionIn } from '@/features/data-sources/schemas/data-source.schemas';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import {
  cellText,
  formatBytes,
  linkingExplanation,
  sharingLabel,
  uploadProblem,
} from '@/features/data-sources/utils/data-source.utils';
import { draftFromSchema, toSelections } from '@/features/data-sources/utils/selection.utils';
import type { PaginatedResponse } from '@/types';

import { mockDataSource, mockFormats, mockSchema } from '../mocks/data-sources.fixtures';
import { paged } from '../mocks/insights.fixtures';

describe('data source utils', () => {
  const formats = mockFormats();

  it('checks a file before upload: refused, unsupported, too large, empty, fine', () => {
    expect(uploadProblem({ name: 'dump.SQL', size: 10 }, formats)).toMatch(/sql dump files/i);
    expect(uploadProblem({ name: 'notes.txt', size: 10 }, formats)).toMatch(
      /\.txt can't be uploaded/,
    );
    expect(uploadProblem({ name: 'big.csv', size: 60 * 1024 * 1024 }, formats)).toBe(
      'The file is 60 MB; the limit is 50 MB.',
    );
    expect(uploadProblem({ name: 'empty.json', size: 0 }, formats)).toBe('The file is empty.');
    expect(uploadProblem({ name: 'shop.sqlite3', size: 2048 }, formats)).toBeNull();
  });

  it('formats sizes, sharing and linking in plain words', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(50 * 1024 * 1024)).toBe('50 MB');
    expect(sharingLabel('shared')).toBe('Shared between websites');
    expect(sharingLabel('something_new')).toBe('something_new');
    expect(linkingExplanation(0)).toMatch(/not used/i);
    expect(linkingExplanation(1)).toMatch(/own database/i);
    expect(linkingExplanation(3)).toMatch(/shared/i);
  });

  it('turns preview values into plain text', () => {
    expect(cellText(null)).toBe('');
    expect(cellText(12.5)).toBe('12.5');
    expect(cellText({ a: 1 })).toBe('{"a":1}');
    expect(cellText('<b>x</b>')).toBe('<b>x</b>');
  });

  it('sends only the fields each engine uses', () => {
    const base = {
      host: 'h',
      port: 5432,
      database: 'd',
      username: 'u',
      password: 'p',
      uri: 'mongodb://x',
      ssl: true,
    };
    expect(toConnectionIn({ ...base, kind: 'mongodb', database: '' })).toEqual({
      kind: 'mongodb',
      uri: 'mongodb://x',
      database: null,
    });
    expect(toConnectionIn({ ...base, kind: 'mysql' })).not.toHaveProperty('uri');
  });

  it('builds the selection from the schema and back', () => {
    const schema = mockSchema();
    const draft = draftFromSchema(schema.datasets);
    expect(draft.customers?.columns).toEqual(['name']);
    expect(toSelections(schema.datasets, draft)).toEqual([]);

    const selected = {
      ...draft,
      products: { selected: true, label: '  ', columns: ['title', 'id', 'price'] },
    };
    expect(toSelections(schema.datasets, selected)).toEqual([
      { name: 'products', label: null, columns: [] },
    ]);
  });
});

describe('data source cache', () => {
  function setup() {
    const queryClient = new QueryClient();
    const all = dataSourceKeys.list({ page: 1, page_size: 20 });
    const forSite = dataSourceKeys.list({ website_id: 'site-1', page: 1, page_size: 20 });
    queryClient.setQueryData(all, paged([mockDataSource({ id: 'a', website_ids: ['site-1'] })]));
    queryClient.setQueryData(
      forSite,
      paged([mockDataSource({ id: 'a', website_ids: ['site-1'] })]),
    );
    return { queryClient, all, forSite };
  }

  it('updates lists in place and drops older states', () => {
    const { queryClient, all } = setup();
    writeDataSource(
      queryClient,
      mockDataSource({
        id: 'a',
        website_ids: ['site-1'],
        name: 'Renamed',
        updated_at: '2026-12-22T09:00:00Z',
      }),
    );
    writeDataSource(
      queryClient,
      mockDataSource({
        id: 'a',
        website_ids: ['site-1'],
        name: 'Old',
        updated_at: '2026-12-21T09:00:00Z',
      }),
    );
    expect(queryClient.getQueryData<PaginatedResponse<DataSource>>(all)?.items[0]?.name).toBe(
      'Renamed',
    );
  });

  it('refetches a filtered list when a website is unlinked, and removes deleted sources', () => {
    const { queryClient, all, forSite } = setup();
    writeDataSource(
      queryClient,
      mockDataSource({ id: 'a', website_ids: [], updated_at: '2026-12-22T09:00:00Z' }),
    );
    expect(queryClient.getQueryState(forSite)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(all)?.isInvalidated).toBe(false);

    removeDataSource(queryClient, 'a');
    expect(queryClient.getQueryData<PaginatedResponse<DataSource>>(all)?.items).toEqual([]);
  });

  it('keeps a list that is known to be out of date marked for refetch after a live row update', async () => {
    const { queryClient, all } = setup();
    await queryClient.invalidateQueries({ queryKey: dataSourceKeys.lists(), refetchType: 'none' });
    writeDataSource(
      queryClient,
      mockDataSource({
        id: 'a',
        website_ids: ['site-1'],
        name: 'Renamed',
        updated_at: '2026-12-22T09:00:00Z',
      }),
    );
    expect(queryClient.getQueryData<PaginatedResponse<DataSource>>(all)?.items[0]?.name).toBe(
      'Renamed',
    );
    expect(queryClient.getQueryState(all)?.isInvalidated).toBe(true);
  });
});
