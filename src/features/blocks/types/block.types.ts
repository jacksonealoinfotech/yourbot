/** Backend `BlockType`. */
export type BlockType = 'visitor' | 'ip';

/** Backend `BlockResponse`. */
export interface Block {
  id: string;
  website_id: string;
  block_type: BlockType;
  /** A visitor ID, or a normalised IP address. */
  value: string;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

/** Backend `BlockCreate`. */
export interface BlockCreate {
  block_type: BlockType;
  value: string;
  reason?: string | null;
}
