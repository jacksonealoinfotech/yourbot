/** Backend `HealthCheck.status`. Typed loosely: the backend declares plain strings. */
export type HealthCheckStatus = 'ok' | 'warning' | 'error' | (string & {});

/** Backend `ChatbotHealth.status`. */
export type ChatbotHealthStatus = 'ok' | 'degraded' | 'down' | (string & {});

/** Backend `HealthCheck`: one thing that was checked, with a fix hint when it isn't ok. */
export interface HealthCheck {
  name: string;
  status: HealthCheckStatus;
  message: string;
  hint?: string | null;
}

/** Backend `ChatbotHealth`. */
export interface ChatbotHealth {
  website_id: string;
  status: ChatbotHealthStatus;
  summary: string;
  checks: HealthCheck[];
  checked_at: string;
}
