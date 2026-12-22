/** Chat and conversation models. Names match `docs/backend/openapi.json`. */
import type { HealthCheck } from '@/features/chatbot-health/types/chatbot-health.types';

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

/** Backend `ChatTestRequest`: explain mode keeps no conversation. */
export interface ChatTestRequest {
  message: string;
}

/** Backend `RetrievedChunk`. `ref` is `P1` (page) or `D1` (database record), or null when unused. */
export interface RetrievedChunk {
  ref: string | null;
  kind: string;
  title: string | null;
  url: string | null;
  score: number;
  above_threshold: boolean;
  in_context: boolean;
  used_in_answer: boolean;
  excerpt: string;
}

/** Backend `RetrievalReport`. */
export interface RetrievalReport {
  query: string;
  top_k: number;
  min_score: number;
  chunks: RetrievedChunk[];
  context_chars: number;
}

/** Backend `ModelReport`. `redacted` means validation removed an invented link, phone or email. */
export interface ModelReport {
  name: string;
  raw_output: string;
  said_found: boolean | null;
  cited_refs: string[];
  redacted: boolean;
  prompt_tokens: number | null;
  completion_tokens: number | null;
}

/** Backend `ContactRefOut`. */
export interface ContactRefOut {
  ref: string;
  type: string;
  value: string;
}

/** Backend `Timings` (milliseconds). */
export interface ChatTestTimings {
  embedding_ms: number;
  search_ms: number;
  llm_ms: number;
  total_ms: number;
}

/** Backend `ChatTestResponse`: how the answer was built. Nothing is saved or counted. */
export interface ChatTestResponse {
  question: string;
  response: ChatResponse;
  checks: HealthCheck[];
  retrieval: RetrievalReport;
  model: ModelReport;
  contacts: ContactRefOut[];
  timings: ChatTestTimings;
  public_cached_answer: boolean;
  explanation: string[];
}
