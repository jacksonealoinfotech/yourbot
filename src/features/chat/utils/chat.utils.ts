import type { Conversation } from '@/features/chat/types/chat.types';

export function conversationTitle(conversation: Pick<Conversation, 'title'>): string {
  return conversation.title?.trim() || 'Untitled conversation';
}
