/**
 * User realtime socket protocol (`docs/backend/realtime.md`). Payloads reuse the REST shapes.
 * Each feature adds the events it consumes to `RealtimeEventMap`.
 */
import type { ApiKey } from '@/features/api-keys/types/api-key.types';
import type { Block } from '@/features/blocks/types/block.types';
import type { Conversation, ConversationChannel } from '@/features/chat/types/chat.types';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import type { FailureEvent } from '@/features/failures/types/failure.types';
import type { UnansweredQuestion } from '@/features/training/types/training.types';
import type { IndexingJob, Website } from '@/features/websites/types/website.types';

/** Every domain event arrives in this envelope. */
export interface RealtimeMessage<TType extends string = string, TData = unknown> {
  type: TType;
  data: TData;
  /** Unique per event. */
  id: string;
  /** ISO time the server emitted it. */
  ts: string;
}

export interface RealtimeEventMap {
  'website.created': { website_id: string; website: Website };
  'website.updated': { website_id: string; website: Website };
  'website.deleted': { website_id: string };
  /** Coalesced: at most once per second per job, always the latest state. */
  'job.updated': { website_id: string; job: IndexingJob };
  'job.finished': { website_id: string; job: IndexingJob };
  /** Key events never contain the secret. */
  'api_key.created': { website_id: string; key: ApiKey };
  'api_key.updated': { website_id: string; key: ApiKey };
  'api_key.revoked': { website_id: string; key: ApiKey };
  'conversation.created': { website_id: string; conversation: Conversation };
  /** Coalesced per conversation: message count and last message time. */
  'conversation.updated': { website_id: string; conversation: Conversation };
  /** A new question the chatbot could not answer, or one asked again. */
  'unanswered_question.recorded': { website_id: string; question: UnansweredQuestion };
  /** Coalesced per website: new traffic was recorded. */
  'analytics.changed': { website_id: string; channel: ConversationChannel };
  /** The owner view of the failed call (no technical detail). */
  'failure.recorded': { website_id: string | null; failure: FailureEvent };
  'block.created': { website_id: string; block: Block };
  'block.deleted': { website_id: string; block: Block };
  'account.updated': { user_id: string; is_active: boolean };
  'data_source.created': { data_source_id: string; data_source: DataSource };
  /** Coalesced per source: status, stage, counts, error and links. */
  'data_source.updated': { data_source_id: string; data_source: DataSource };
  'data_source.deleted': { data_source_id: string };
}

export type RealtimeEventType = keyof RealtimeEventMap;

export type RealtimeEvent<TType extends RealtimeEventType = RealtimeEventType> = RealtimeMessage<
  TType,
  RealtimeEventMap[TType]
>;

/** `{"type":"ready"}`: sent once the auth frame is accepted. */
export interface RealtimeReadyData {
  socket: 'user' | 'admin';
  user_id: string;
  /** Epoch seconds (server clock). */
  token_expires_at: number;
  heartbeat_seconds: number;
  server_time: string;
}

/** Close codes the server uses (see the protocol doc). */
export const REALTIME_CLOSE_CODES = {
  NORMAL: 1000,
  POLICY_VIOLATION: 1008,
  UNAUTHORIZED: 4401,
  FORBIDDEN: 4403,
  TOO_SLOW: 4408,
  TOO_MANY_SOCKETS: 4429,
  /** Client-side: no frame (not even a heartbeat) for too long. */
  HEARTBEAT_TIMEOUT: 4000,
} as const;

export type RealtimeConnectionStatus =
  /** Signed out, or not started. */
  | 'idle'
  | 'connecting'
  | 'connected'
  /** Lost the connection; retrying with backoff. */
  | 'reconnecting'
  /** Gave up (protocol error). The app falls back to polling. */
  | 'stopped';
