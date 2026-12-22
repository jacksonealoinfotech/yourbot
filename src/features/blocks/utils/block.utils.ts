import type { VisitorStats } from '@/features/analytics/types/analytics.types';
import type { Block, BlockCreate } from '@/features/blocks/types/block.types';

/** Newest first. */
export function sortBlocks(blocks: readonly Block[]): Block[] {
  return [...blocks].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function upsertBlock(blocks: readonly Block[], block: Block): Block[] {
  return blocks.some((item) => item.id === block.id)
    ? blocks.map((item) => (item.id === block.id ? block : item))
    : [block, ...blocks];
}

/** Whether a block (existing or about to be created) applies to a visitor row. */
export function blockAppliesToVisitor(
  block: Pick<BlockCreate, 'block_type' | 'value'>,
  visitor: Pick<VisitorStats, 'visitor_id' | 'ip_addresses'>,
): boolean {
  return block.block_type === 'visitor'
    ? visitor.visitor_id !== null && visitor.visitor_id === block.value
    : visitor.ip_addresses.includes(block.value);
}

/** The blocks behind a visitor's `is_blocked` flag (its visitor ID or any of its IPs). */
export function blocksForVisitor(
  blocks: readonly Block[],
  visitor: Pick<VisitorStats, 'visitor_id' | 'ip_addresses'>,
): Block[] {
  return blocks.filter((block) => blockAppliesToVisitor(block, visitor));
}

export const BLOCK_TYPE_LABEL: Record<Block['block_type'], string> = {
  visitor: 'Visitor',
  ip: 'IP address',
};
