import type { ConversationChannel } from '@/features/chat/types/chat.types';

/** Backend `FailureReason`. */
export type FailureReason =
  | 'INVALID_API_KEY'
  | 'API_KEY_REVOKED'
  | 'ORIGIN_NOT_ALLOWED'
  | 'WEBSITE_DELETED'
  | 'WEBSITE_SUSPENDED'
  | 'OWNER_ACCOUNT_DISABLED'
  | 'WEBSITE_NOT_READY'
  | 'VISITOR_BLOCKED'
  | 'IP_BLOCKED'
  | 'RATE_LIMIT_VISITOR'
  | 'RATE_LIMIT_IP'
  | 'RATE_LIMIT_API_KEY'
  | 'INVALID_REQUEST'
  | 'CONVERSATION_NOT_FOUND'
  | 'EMBEDDING_UNAVAILABLE'
  | 'VECTOR_STORE_UNAVAILABLE'
  | 'LLM_UNAVAILABLE'
  | 'INTERNAL_ERROR';

/** Backend `UsageStatus`: the outcome of one chatbot request. */
export type UsageStatus =
  'answered' | 'no_answer' | 'blocked' | 'rate_limited' | 'rejected' | 'error';

/**
 * Who can fix it. The schema types it as a plain string documented as
 * `owner | visitor | platform`, so other values are shown as they are.
 */
export type FailureResponsibility = 'owner' | 'visitor' | 'platform' | (string & {});

/** Backend `FailureReasonInfo`. */
export interface FailureReasonInfo {
  reason: FailureReason;
  title: string;
  description: string;
  /** What the website owner can do about it. */
  hint: string;
  responsibility: FailureResponsibility;
}

/** Backend `FailureReasonStat`. */
export interface FailureReasonStat extends FailureReasonInfo {
  count: number;
  last_seen: string;
  websites_affected: number;
}

/** Backend `DailyFailures` (UTC day; days without failures are absent). */
export interface DailyFailures {
  date: string;
  failures: number;
}

/** Backend `FailureSummary`. */
export interface FailureSummary {
  website_id: string | null;
  days: number;
  total_requests: number;
  total_failures: number;
  /** Failed / total calls, 0-1. */
  failure_rate: number;
  by_reason: FailureReasonStat[];
  daily: DailyFailures[];
}

/** Backend `FailureEventOut`. */
export interface FailureEvent {
  id: string;
  created_at: string;
  website_id: string | null;
  channel: ConversationChannel;
  status: UsageStatus;
  http_status: number | null;
  failure: FailureReasonInfo;
  visitor_id: string | null;
  ip_address: string | null;
  origin: string | null;
  conversation_id: string | null;
}

export interface FailureFilters {
  days: number;
  channel?: ConversationChannel;
  reason?: FailureReason;
}
