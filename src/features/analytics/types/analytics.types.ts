/** Backend `DailyUsage`: one UTC calendar day (`YYYY-MM-DD`); days without traffic are absent. */
export interface DailyUsage {
  date: string;
  requests: number;
  unique_visitors: number;
}

/** Backend `UsageSummary` for one website (widget traffic only; playground tests are excluded). */
export interface UsageSummary {
  website_id: string | null;
  days: number;
  total_requests: number;
  answered: number;
  no_answer: number;
  blocked: number;
  rate_limited: number;
  errors: number;
  cached_responses: number;
  unique_visitors: number;
  unique_ips: number;
  conversations: number;
  avg_latency_ms: number | null;
  daily: DailyUsage[];
}

/** Backend `VisitorStats`. */
export interface VisitorStats {
  /** `visitor_id`, or `ip:<address>` when the widget sent no visitor ID. */
  visitor_key: string;
  visitor_id: string | null;
  requests: number;
  blocked_requests: number;
  conversations: number;
  /** At most 10. */
  ip_addresses: string[];
  first_seen: string;
  last_seen: string;
  is_blocked: boolean;
}

/** Periods offered in the UI (the API accepts 1-365). */
export const ANALYTICS_PERIODS = [7, 30, 90] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];
export const DEFAULT_ANALYTICS_PERIOD: AnalyticsPeriod = 30;
