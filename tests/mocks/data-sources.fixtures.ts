import type { ChatTestResponse } from '@/features/chat/types/chat.types';
import type { ChatbotHealth } from '@/features/chatbot-health/types/chatbot-health.types';
import type {
  DataSource,
  FormatsResponse,
  SchemaResponse,
} from '@/features/data-sources/types/data-source.types';

import { WEBSITE_ID } from './websites.fixtures';

export const SOURCE_ID = '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d';

export function mockFormats(overrides: Partial<FormatsResponse> = {}): FormatsResponse {
  return {
    connections: [
      {
        kind: 'postgres',
        title: 'PostgreSQL',
        extensions: [],
        recommended_for: 'Shops and apps on Postgres',
      },
      {
        kind: 'mysql',
        title: 'MySQL / MariaDB',
        extensions: [],
        recommended_for: 'WordPress and PHP shops',
      },
      { kind: 'mongodb', title: 'MongoDB', extensions: [], recommended_for: 'Document databases' },
    ],
    uploads: [
      {
        kind: 'sqlite_file',
        title: 'SQLite',
        extensions: ['.sqlite', '.sqlite3', '.db'],
        recommended_for: 'SQL backups',
      },
      {
        kind: 'csv_file',
        title: 'CSV / TSV',
        extensions: ['.csv', '.tsv'],
        recommended_for: 'One spreadsheet',
      },
      {
        kind: 'json_file',
        title: 'JSON',
        extensions: ['.json', '.jsonl', '.ndjson'],
        recommended_for: 'NoSQL backups',
      },
    ],
    refused: {
      '.sql': "SQL dump files can't be imported safely. Export a .sqlite file instead.",
      '.xlsx': 'Excel files are not supported. Save the sheet as .csv.',
    },
    max_upload_bytes: 50 * 1024 * 1024,
    ...overrides,
  };
}

export function mockDataSource(overrides: Partial<DataSource> = {}): DataSource {
  return {
    id: SOURCE_ID,
    owner_id: '7f9c2ba4-e88f-4d2b-9a43-5a2f7c1d0e11',
    name: 'Shop database',
    kind: 'postgres',
    website_ids: [WEBSITE_ID],
    sharing: 'dedicated',
    connection: {
      host: 'db.example.com',
      port: 5432,
      database: 'shop',
      username: 'reader',
      ssl: true,
      display: 'reader@db.example.com:5432/shop',
    },
    upload: null,
    datasets: [{ name: 'products', label: 'Products', columns: [], max_rows: null }],
    status: 'ready',
    current_stage: null,
    rows_synced: 1200,
    chunks_indexed: 85,
    error_message: null,
    last_synced_at: '2026-12-22T08:00:00Z',
    sync_interval_hours: 24,
    next_sync_at: '2026-12-23T08:00:00Z',
    created_at: '2026-12-20T08:00:00Z',
    updated_at: '2026-12-22T08:00:00Z',
    ...overrides,
  };
}

export function mockSchema(overrides: Partial<SchemaResponse> = {}): SchemaResponse {
  return {
    data_source_id: SOURCE_ID,
    truncated: false,
    datasets: [
      {
        name: 'products',
        estimated_rows: 1200,
        selected: false,
        label: null,
        columns: [
          { name: 'id', type: 'integer', blocked: false, selected: false },
          { name: 'title', type: 'text', blocked: false, selected: false },
          { name: 'price', type: 'numeric', blocked: false, selected: false },
        ],
      },
      {
        name: 'customers',
        estimated_rows: 300,
        selected: false,
        label: null,
        columns: [
          { name: 'name', type: 'text', blocked: false, selected: false },
          { name: 'password_hash', type: 'text', blocked: true, selected: false },
        ],
      },
    ],
    ...overrides,
  };
}

export function mockHealth(overrides: Partial<ChatbotHealth> = {}): ChatbotHealth {
  return {
    website_id: WEBSITE_ID,
    status: 'ok',
    summary: 'Everything is working.',
    checks: [
      { name: 'Website knowledge', status: 'ok', message: 'Indexed: 42 pages.', hint: null },
      { name: 'API keys', status: 'ok', message: '1 active key(s).', hint: null },
    ],
    checked_at: new Date(Date.now() - 2 * 60_000).toISOString(),
    ...overrides,
  };
}

export function mockChatTest(overrides: Partial<ChatTestResponse> = {}): ChatTestResponse {
  return {
    question: 'Do you ship to Canada?',
    response: {
      conversation_id: 'conv-test',
      website_id: WEBSITE_ID,
      answer: 'Yes, we ship to Canada within 5 days.',
      actions: [],
      sources: [],
      suggested_questions: [],
      metadata: {
        model: 'gpt-test',
        response_time_ms: 1800,
        cached: false,
        found_in_website: true,
      },
    },
    checks: [
      { name: 'Search index', status: 'ok', message: '310 searchable passages.', hint: null },
    ],
    retrieval: {
      query: 'Do you ship to Canada?',
      top_k: 8,
      min_score: 0.5,
      context_chars: 1800,
      chunks: [
        {
          ref: 'P1',
          kind: 'page',
          title: 'Shipping policy',
          url: 'https://example.com/shipping',
          score: 0.82,
          above_threshold: true,
          in_context: true,
          used_in_answer: true,
          excerpt: 'We ship to Canada and the US.',
        },
        {
          ref: 'D1',
          kind: 'data',
          title: null,
          url: null,
          score: 0.61,
          above_threshold: true,
          in_context: true,
          used_in_answer: false,
          excerpt: 'country: Canada | days: 5',
        },
        {
          ref: null,
          kind: 'page',
          title: 'Careers',
          url: 'javascript:alert(1)',
          score: 0.21,
          above_threshold: false,
          in_context: false,
          used_in_answer: false,
          excerpt: 'Join our team.',
        },
      ],
    },
    model: {
      name: 'gpt-test',
      raw_output: '{"answer": "<b>Yes</b>", "refs": ["P1"]}',
      said_found: true,
      cited_refs: ['P1'],
      redacted: false,
      prompt_tokens: 1200,
      completion_tokens: 80,
    },
    contacts: [{ ref: 'C1', type: 'email', value: 'help@example.com' }],
    timings: { embedding_ms: 120, search_ms: 40, llm_ms: 1600, total_ms: 1800 },
    public_cached_answer: false,
    explanation: ['Found 3 passages.', 'Sent 2 to the AI.', 'The AI cited P1.'],
    ...overrides,
  };
}
