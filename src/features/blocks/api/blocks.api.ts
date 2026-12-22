import { API_ENDPOINTS } from '@/constants/api.constants';
import type { Block, BlockCreate } from '@/features/blocks/types/block.types';
import { apiClient } from '@/lib/axios';
import type { MessageResponse } from '@/types';

export const blocksApi = {
  /** Every block of the website (not paginated by the backend). */
  async list(websiteId: string): Promise<Block[]> {
    const response = await apiClient.get<Block[]>(API_ENDPOINTS.BLOCKS.LIST(websiteId));
    return response.data;
  },

  async create(websiteId: string, payload: BlockCreate): Promise<Block> {
    const response = await apiClient.post<Block>(API_ENDPOINTS.BLOCKS.LIST(websiteId), payload);
    return response.data;
  },

  async remove(websiteId: string, blockId: string): Promise<MessageResponse> {
    const response = await apiClient.delete<MessageResponse>(
      API_ENDPOINTS.BLOCKS.BY_ID(websiteId, blockId),
    );
    return response.data;
  },
};
