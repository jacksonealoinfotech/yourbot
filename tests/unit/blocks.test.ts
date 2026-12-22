import { describe, expect, it } from 'vitest';

import { blockFormSchema } from '@/features/blocks/schemas/block.schemas';
import type { Block } from '@/features/blocks/types/block.types';
import { blocksForVisitor, sortBlocks } from '@/features/blocks/utils/block.utils';

function block(overrides: Partial<Block>): Block {
  return {
    id: 'b1',
    website_id: 'site',
    block_type: 'visitor',
    value: 'v-1',
    reason: null,
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
    ...overrides,
  };
}

describe('blockFormSchema', () => {
  it('accepts IPv4 and IPv6 addresses for IP blocks', () => {
    for (const value of ['203.0.113.7', '2001:db8::1']) {
      expect(blockFormSchema.safeParse({ block_type: 'ip', value, reason: '' }).success).toBe(true);
    }
  });

  it('rejects an invalid IP on the value field', () => {
    const result = blockFormSchema.safeParse({ block_type: 'ip', value: '999.1.1.1', reason: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['value']);
  });

  it('trims values and enforces the backend limits', () => {
    expect(
      blockFormSchema.parse({ block_type: 'visitor', value: '  v-1  ', reason: ' spam ' }),
    ).toEqual({ block_type: 'visitor', value: 'v-1', reason: 'spam' });
    expect(
      blockFormSchema.safeParse({ block_type: 'visitor', value: 'x'.repeat(129), reason: '' })
        .success,
    ).toBe(false);
    expect(
      blockFormSchema.safeParse({ block_type: 'visitor', value: 'v', reason: 'x'.repeat(501) })
        .success,
    ).toBe(false);
  });
});

describe('block utils', () => {
  it('finds the blocks behind a visitor (by ID or any of its IPs)', () => {
    const blocks = [
      block({ id: 'a', block_type: 'visitor', value: 'v-1' }),
      block({ id: 'b', block_type: 'ip', value: '203.0.113.7' }),
      block({ id: 'c', block_type: 'ip', value: '198.51.100.1' }),
    ];
    expect(
      blocksForVisitor(blocks, { visitor_id: 'v-1', ip_addresses: ['203.0.113.7'] }).map(
        (item) => item.id,
      ),
    ).toEqual(['a', 'b']);
    // A visitor without an ID never matches a visitor block.
    expect(blocksForVisitor(blocks, { visitor_id: null, ip_addresses: [] })).toEqual([]);
  });

  it('sorts newest first', () => {
    expect(
      sortBlocks([
        block({ id: 'old', created_at: '2026-12-01T00:00:00Z' }),
        block({ id: 'new', created_at: '2026-12-21T00:00:00Z' }),
      ]).map((item) => item.id),
    ).toEqual(['new', 'old']);
  });
});
