/** Chat and conversation models. Names match `docs/backend/openapi.json`. */

/** `ActionType` */
export type ChatActionType = 'link' | 'call' | 'email' | 'whatsapp';

/** `ChatAction`: rendered only after its URL passes the scheme guard. */
export interface ChatAction {
  type: ChatActionType;
  label: string;
  value: string;
  url: string;
  is_external?: boolean;
}

/** `ChatSource` */
export interface ChatSource {
  title: string | null;
  url: string;
  relevance: number;
}

/** `ChatMetadata` */
export interface ChatMetadata {
  model: string;
  response_time_ms: number;
  cached?: boolean;
  found_in_website?: boolean;
}

/** `ChatRequest` */
export interface ChatRequest {
  message: string;
  conversation_id?: string | null;
}

/** `ChatResponse`: the authoritative answer (`final` event of the stream). */
export interface ChatResponse {
  conversation_id: string;
  website_id: string;
  message_id?: string | null;
  answer: string;
  actions?: ChatAction[];
  sources?: ChatSource[];
  suggested_questions?: string[];
  metadata: ChatMetadata;
}

/** `ConversationChannel`: `widget` = real visitors, `playground` = the owner's tests. */
export type ConversationChannel = 'widget' | 'playground';

/** `ConversationResponse` */
export interface Conversation {
  id: string;
  website_id: string;
  channel: ConversationChannel;
  visitor_id: string | null;
  title: string | null;
  message_count: number;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

/** `MessageRole` */
export type MessageRole = 'user' | 'assistant';

/** `MessageOut` */
export interface ConversationMessage {
  id: string;
  conversation_id: string;
  sequence: number;
  role: MessageRole;
  content: string;
  actions: ChatAction[];
  sources: ChatSource[];
  suggested_questions: string[];
  model: string | null;
  response_time_ms: number | null;
  created_at: string;
}

/** Events of `POST /websites/{id}/chat/stream`. */
export interface ChatStreamMeta {
  conversation_id: string;
  website_id: string;
}

export interface ChatStreamError {
  code: string;
  message: string;
}
