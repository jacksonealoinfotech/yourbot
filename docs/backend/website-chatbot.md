# Website AI Chatbot Platform

A public SaaS. Anyone can sign up, add their website and generate an API key. They paste one
`<script>` tag into their site, and visitors then get an AI assistant that answers only from that
website's content. Each answer comes with validated actions (call, email, WhatsApp, page links),
sources and suggested questions. Owners see usage analytics and can block abusive visitors.
Platform admins get a cross-tenant admin API.

Everything runs on free, self-hosted components: Ollama (`qwen3` and `nomic-embed-text`),
Qdrant, MongoDB and Redis.

## 1. Product flow

```
sign up / log in ──► POST /websites {url} ──► worker crawls + indexes ──► status = ready
                                                                            │
          POST /websites/{id}/api-keys ──► wcb_live_… (shown once) + embed snippet
                                                                            │
  customer's site: <script src=".../widget.js" data-api-key="wcb_live_…" defer></script>
                                                                            │
          visitor asks ──► POST /public/chat[/stream] (X-API-Key) ──► grounded answer
```

The site changed? The owner presses **Refresh** (`POST /websites/{id}/refresh`). Cached answers
for that site stop being served immediately, and a re-crawl re-embeds only the pages that changed.

## 2. API overview (prefix `/api/v1`)

| Who | Endpoint | Purpose |
|---|---|---|
| anyone | `POST /auth/otp/request` `{email}`, then `POST /auth/otp/verify` `{email, code}` | Owner sign-in with an emailed 6-digit code: valid 30 minutes, once, 5 tries. 5 codes per email per hour |
| admin | `POST /auth/login` `{email, password}` | Admin sign-in. Owners get 403 |
| anyone | `POST /auth/register` `{email, full_name}`, `/auth/refresh`, `/auth/logout` | Accounts; refresh tokens rotate, and reuse detection revokes the whole token family |
| owner | `POST/GET /websites`, `GET/PATCH/DELETE /websites/{id}` | Manage sites (quota `MAX_WEBSITES_PER_USER`) |
| owner | `POST /websites/{id}/refresh` `{full_reindex?}` | Refresh the cache and re-crawl (cooldown `CRAWLER_REFRESH_COOLDOWN_SECONDS`). Returns 202, or 200 with the already-running job |
| owner | `GET /websites/{id}/status`, `/jobs`, `/pages`, `/contacts`, `GET /indexing-jobs/{id}` | Indexing progress and extracted data |
| owner | `POST/GET /websites/{id}/api-keys`, `PATCH/DELETE …/{key_id}`, `POST …/{key_id}/rotate` | API keys. Optional `allowed_origins` locks a key to your domains |
| owner | `POST /websites/{id}/chat[/stream]` | Playground for testing your bot (not counted in analytics) |
| owner | `GET /websites/{id}/chatbot/health` | Is the chatbot working right now? `status` ok, degraded or down, plus checks (knowledge, suspension, search index, AI and embedding models, API keys, databases, last 24 h failures), each with a fix hint |
| owner | `POST /websites/{id}/chat/test` `{message}` | Ask a test question and see how the answer was built: retrieved passages with scores, which reached the model and were cited, raw model output, whether validation removed anything, timings and a plain-language explanation. Nothing is saved, cached or counted; 20 per minute |
| owner | `GET /websites/{id}/conversations[/{cid}[/messages]]`, `DELETE …/{cid}` | Read and delete visitor conversations |
| owner | `GET /websites/{id}/unanswered-questions?status=open`, `PATCH/DELETE …/{qid}` | Questions the chatbot could not answer, with counts; ignore or delete them. See §5c |
| owner | `POST /websites/{id}/unanswered-questions/{qid}/answer` `{answer, mode?, similar_questions?}` | Teach the chatbot what to reply to that question and similar ones |
| owner | `GET/POST /websites/{id}/trained-answers`, `PATCH/DELETE …/{aid}` | Manage taught answers, or add one before anyone asks |
| owner | `GET/PUT /websites/{id}/chat-rules` `{rules: [...], hidden_contacts?: ["phone"]}` | Rules for how the chatbot replies and what it must not reveal. See §5d |
| owner | `GET/PUT /websites/{id}/starter-questions` `{questions: [...]}` | Up to 4 questions (120 characters each) visitors can click when the chat opens. `[]` shows none, `null` restores the defaults |
| owner | `GET /websites/{id}/analytics?days=30` | API calls, unique visitors and IPs, answered vs no-answer, blocked, rate-limited, errors, cache hits, latency, daily trend |
| owner | `GET /websites/{id}/analytics/visitors` | Visitors ranked by request count ("who hit it the most") |
| owner | `GET/POST /websites/{id}/blocks`, `DELETE …/{block_id}` | Block or unblock a visitor ID or an IP address |
| owner | `GET /websites/{id}/failures/summary`, `GET /websites/{id}/failures?reason=` | Why your chatbot's API calls failed: failure rate, count per reason with an explanation and a fix hint, and every failed call (see §5a) |
| owner | `GET /data-sources/formats`, `POST /data-sources/test` | Supported databases and files; test connection details without saving them |
| owner | `POST /data-sources` (connect), `POST /data-sources/upload` (multipart backup) | Add a PostgreSQL / MySQL / MongoDB database or a `.sqlite` / `.csv` / `.json` backup, linked to one website (its own data) or several (shared). See §5b |
| owner | `GET /data-sources?website_id=`, `GET/PATCH/DELETE /data-sources/{id}` | List, choose tables and columns, link or unlink websites, schedule, replace credentials, delete |
| owner | `GET /data-sources/{id}/schema`, `GET /data-sources/{id}/preview?dataset=`, `POST /data-sources/{id}/sync` | Tables/collections and columns to choose from (secret columns flagged), a 5-row preview, re-read now (202 queued, 200 already queued) |
| widget | `GET /public/chat/config` | Name, readiness and starter questions |
| widget | `POST /public/chat`, `POST /public/chat/stream` | Ask. Body: `{message, visitor_id, conversation_id?}` |
| widget | `GET /public/chat/conversations/{cid}/messages?visitor_id=` | A visitor's own history |
| admin | `GET /admin/overview`, `/admin/usage` | Platform KPIs and usage |
| admin | `GET /admin/users`, `PATCH /admin/users/{id}/status` | Accounts with site and request counts. `{is_active: false}` blocks a user: it ends their sessions and stops their chatbots; `true` unblocks |
| admin | `DELETE /admin/users/{id}` | Delete a user with their websites, API keys, search data, visitor conversations, uploads and database credentials. Cannot be undone; the email can register again. Usage events stay until they expire. If it fails partway the user stays blocked: repeat the call |
| admin | `GET /admin/websites`, `/admin/websites/top`, `PATCH /admin/websites/{id}/suspension` | Every site, the busiest bots, and suspend or reinstate |
| admin | `GET /admin/jobs?status=` | Indexing queue across tenants |
| admin | `GET /admin/data-sources?status=&owner_id=` | Every owner's databases and uploads, with sync status and errors (never credentials) |
| admin | `GET /admin/failures/summary`, `GET /admin/failures?reason=&website_id=&owner_id=&unattributed=` | Failures across the platform with technical detail, the websites failing most, and failures from unknown keys |

Interactive docs are served at `/docs` (outside production).

**Realtime:** `wss://…/api/v1/ws/user` (a user's own data) and `wss://…/api/v1/ws/admin`
(platform-wide) push every change listed above as it happens. See [realtime.md](realtime.md).

### Streaming (SSE)

`/chat/stream` emits `meta` (conversation ID), then `delta` events (`{text}`, the answer text as it
is generated), then `final` (the complete, **validated** `ChatResponse`), then `done`. If something
fails it emits `error` (`{code, message}`) instead. Clients must replace the streamed text with
`final.answer`, because validation may redact parts of it (see §6).

## 3. The widget

`GET /widget.js` serves a dependency-free script. It:

* builds its UI in a closed shadow DOM, so the host page's CSS cannot break it;
* sets all server and model text with `textContent`, never with `innerHTML`;
* re-checks every action URL against the `https` / `http` / `tel` / `mailto` schemes before rendering it;
* keeps an anonymous `visitor_id` in `localStorage` and the conversation ID in `sessionStorage`;
* streams answers over `fetch` and SSE, and renders a small Markdown subset as DOM nodes;
* restores the conversation when the visitor moves to another page in the same tab;
* uses the website's own font, fills the screen on phones, and works with keyboard and screen readers.

| Optional attribute | Effect |
|---|---|
| `data-title` | Name in the header (default: the website's name) |
| `data-greeting` | Welcome headline (default: "Hi, how can we help?") |
| `data-color` | Brand colour as hex. Text on it switches between white and dark to stay readable |
| `data-theme` | `light` (default), `dark`, or `auto` to follow the visitor's device |
| `data-position` | `right` (default) or `left` |
| `data-api-base` | API address, when it differs from the script's |

Public endpoints send `Access-Control-Allow-Origin: *` without credentials, so any site can call
them. A key with `allowed_origins` is still rejected (403) from any other origin. This is a
browser-level restriction: a server-side caller can forge `Origin`, so the per-key, per-IP and
per-visitor rate limits are what actually protect a key.

## 4. Caching (Redis)

| Key | Content | Invalidation |
|---|---|---|
| `apikey:{sha256}` | Resolved key → website/owner context | Key revoke or rotate, website delete or suspend, owner disabled (and `API_KEY_CACHE_TTL_SECONDS`) |
| `site:{id}:v{cache_version}:answer:{sha}` | Full answer to a first-turn question (normalised) | Refresh bumps `cache_version` and deletes `site:{id}:*` |
| `site:{id}:v{ver}:contacts` | Verified contacts | Same |
| `site:{id}:blocks` | Blocklist | Block or unblock |
| `embed:{model}:{sha}` | Query embedding | TTL only (content-independent) |
| rate-limit counters | Fixed-window counters per visitor, IP and key | Window expiry |

Follow-up turns are never served from the cache, because they depend on conversation history.
Only answers found in the site's content are cached. If Redis is unavailable, the cache and rate
limiter fall back to process memory with a warning. Production requires `REDIS_ENABLED=true`.

## 5a. Failure reports

Every failed chatbot call is stored in `usage_events` with a `failure_reason`, the HTTP status
returned, and (for admins only) a technical `failure_detail`. The reasons, each with a title,
an explanation, a fix hint and who is responsible, are defined in
`app/modules/analytics/failures.py`:

| Reason | HTTP | Who can fix it |
|---|---|---|
| `INVALID_API_KEY` | 401 | owner (admin-only: an unknown key cannot be tied to an account) |
| `API_KEY_REVOKED`, `ORIGIN_NOT_ALLOWED`, `WEBSITE_DELETED`, `WEBSITE_NOT_READY` | 401/403/409 | owner |
| `RATE_LIMIT_API_KEY` | 429 | owner |
| `VISITOR_BLOCKED`, `IP_BLOCKED`, `RATE_LIMIT_VISITOR`, `RATE_LIMIT_IP`, `INVALID_REQUEST`, `CONVERSATION_NOT_FOUND` | 403/429/422/404 | caused by a visitor |
| `WEBSITE_SUSPENDED`, `OWNER_ACCOUNT_DISABLED` | 403 | platform admin |
| `EMBEDDING_UNAVAILABLE`, `VECTOR_STORE_UNAVAILABLE`, `LLM_UNAVAILABLE`, `INTERNAL_ERROR` | 502/500 | platform |

* Owners see failures for their own websites only, including playground calls (use
  `channel=widget` to see only live traffic). They never see `failure_detail`, which can contain
  internal hostnames or errors.
* Admins see everything: owner email, website, user agent, technical detail, and unattributed
  failures. Unattributed failures store only the first characters of the presented key, which is
  enough for support to recognise a typo without storing secrets.
* Recording is sampled during floods: at most 30 events per website, reason and IP per minute.
  This stops an attacker sending bad keys from filling the database.
* The widget also sends `X-Visitor-ID`, so even a call rejected before its body is read (for
  example, for a bad key) can be linked to a visitor.
* Not recorded: calls with a valid key whose JSON body fails schema validation (for example, a
  missing `message` or a malformed `visitor_id`). FastAPI rejects these before the endpoint runs;
  the caller still gets a 422 with field-level details. The official widget never sends such
  bodies.
* Indexing failures are reported separately, per job (`GET /websites/{id}/jobs`, `/admin/jobs`):
  each job has an `error_message` and per-page `error_details`.

## 5b. Owner data sources (databases and backups)

Owners can feed the chatbot extra business data that is not on the website (products, prices,
stock, FAQs, branches) from their own database or from an uploaded backup.

**Sources**

| Kind | How | Notes |
|---|---|---|
| PostgreSQL, MySQL / MariaDB | host, port, database, username, password, SSL on/off | Use a **read-only** database user. Tables and views are listed from the catalogue |
| MongoDB | `mongodb://` or `mongodb+srv://` connection string (+ database) | Columns are discovered by sampling 100 documents |
| `.sqlite` / `.sqlite3` / `.db` upload | **Recommended for SQL backups**: a whole database in one file | Opened read-only, immutable, defensive mode, untrusted schema |
| `.csv` / `.tsv` upload | One table or spreadsheet | Delimiter and encoding detected |
| `.json` / `.jsonl` / `.ndjson` upload | **Recommended for NoSQL backups** (`mongoexport` output) | Array of objects, JSON Lines, or `{"name": [objects], …}` = several tables |

`.sql` dumps are refused on purpose: importing one means executing an arbitrary script in a real
database server, and dumps are dialect-specific. `.bson`, archives, `.bak` and Excel files are
refused with a message saying what to export instead (`GET /data-sources/formats`).

**One database per website, or a shared one: the owner chooses.** `website_ids` with one ID
makes it that website's own data (`sharing: "dedicated"`); several IDs make it shared
(`"shared"`). Rows are indexed into each linked website's knowledge base separately, so
retrieval stays strictly per website. Unlinking a website removes the data from that chatbot
immediately; deleting the source removes it everywhere (and deletes an uploaded file).

**Flow:** connect (the connection is tested first) → `GET /schema` → `PATCH {datasets: [{name,
label?, columns?, max_rows?}]}` → the sync starts. Uploads use every table straight away.
`POST /sync` re-reads on demand; `sync_interval_hours` re-reads automatically
(minimum `DATA_SOURCE_MIN_SYNC_INTERVAL_HOURS`). Progress is pushed on the sockets
(`data_source.updated`).

**How it reaches the chatbot:** each row becomes a `column: value | …` line; rows are packed
into ~`CHUNK_SIZE_CHARS` chunks, embedded, and stored with `source_type: "data"`. Syncs are
incremental (unchanged records keep their vectors; removed rows are deleted) and invalidate the
linked websites' answer caches. In the prompt, database records are labelled `D1, D2…` as
"database records, no link"; they never become link actions or `sources`.

**Safety**

* No owner-written SQL or query is ever run. Table and column names come from the database's own
  catalogue and are quoted; sessions are read-only (PostgreSQL `default_transaction_read_only`,
  MySQL `SET SESSION TRANSACTION READ ONLY`) with statement time limits; verified live that writes
  are rejected even when connecting with an account that has write rights.
* Columns that look like secrets (password, hash, token, api key, card number, CVV, IBAN, SSN,
  OTP…) are never read and cannot be selected.
* Database hosts must resolve only to public addresses (same SSRF rules as the crawler), on an
  allowed port (`DATA_SOURCE_ALLOWED_PORTS`); SQL connections are made to the validated IP.
  MongoDB uses `directConnection` and either TLS hostname verification or the pinned IP.
  `DATA_SOURCE_ALLOW_PRIVATE_HOSTS=true` is for local development only.
* Passwords and connection strings are encrypted at rest (Fernet, `DATA_SOURCE_ENCRYPTION_KEY`,
  otherwise derived from `SECRET_KEY`) and never returned by the API.
* Limits: `MAX_DATA_SOURCES_PER_USER`, `DATA_SOURCE_MAX_DATASETS`, `…_MAX_ROWS_PER_DATASET`,
  `…_MAX_ROWS_TOTAL`, `…_MAX_COLUMNS`, `…_MAX_CELL_CHARS`, `DATA_UPLOAD_MAX_BYTES` (50 MB);
  connection tests are rate limited (`DATA_SOURCE_TEST_RATE_LIMIT` per minute).
* Database content is untrusted like page content: it is delimited and neutralised in the prompt.

**Status values:** `needs_setup` (no tables chosen) → `pending` → `syncing` → `ready` / `failed`
(`error_message` says why, e.g. wrong password, SSL mismatch, table removed). Wrong credentials
or unreadable files fail immediately; temporary problems (embedding service down) are retried.

## 5c. Unanswered questions and trained answers

When the chatbot replies that it does not know, the question is stored in `unanswered_questions`:
one row per distinct question, with `times_asked`, the bot's reply and the visitor's previous
message. Greetings and gibberish are not logged, and neither is `POST /chat/test`.

The owner answers it with a `mode`:

- `exact` (default): `answer` is sent word for word.
- `guide`: `answer` is an instruction the AI follows, e.g. "Say pricing depends on scope and ask
  for their requirements".

How a taught answer is found:

1. A message identical to an example question (ignoring case, spacing and final punctuation) gets
   an `exact` answer immediately, without the AI model.
2. Otherwise the nearest example questions (`TRAINED_ANSWER_MIN_SCORE`, at most
   `TRAINED_ANSWER_MAX_CANDIDATES` answers) go to the model, which picks the one that asks the same
   thing, or none. For `exact` answers the backend then inserts the owner's text itself. While
   streaming, `delta` may show the model's wording; `final.answer` is authoritative.

`metadata.trained_answer_id` tells which taught answer a reply used. Saving or deleting one clears
the website's cached replies. If an answered question fails again, or its answer is deleted, it
returns to `open`.

## 5d. Chat rules

Up to 20 plain-language rules per website (500 characters each), e.g. "Do not talk about payment
details" or "Always answer formally". `PUT` replaces the whole list and clears cached replies.
Rules are added to the model's instructions; they cannot switch off the built-in safety rules. When
one stops an answer, the visitor gets a polite refusal, without sources, and the question is not
logged as unanswered. `exact` trained answers are sent as written, whatever the rules say.

`hidden_contacts` (`phone`, `whatsapp`, `email`) is enforced in code: those values are removed from
the pages, history and contact list before the model sees them. If phone and WhatsApp share one
number, hide both.

Written rules guide the AI model; they are not access control, and a model can still slip. Information that must never leak should not
be in the indexed pages or linked data sources at all.

## 5. Data

### MongoDB collections

| Collection | Purpose | Key indexes and rules |
|---|---|---|
| `users`, `refresh_tokens` | Accounts and rotating sessions | unique email; TTL on expired tokens |
| `websites` | Owner, status, counters, `cache_version`, `is_suspended`, embedded `crawl_config` | unique `(owner_id, root_url)` among non-deleted rows |
| `website_pages` | Cleaned content, `content_hash` and `indexed_content_hash`, status | unique `(website_id, url_hash)` |
| `website_contacts` | Phone, email and WhatsApp numbers found on the site | unique `(website_id, type, value)` |
| `indexing_jobs` | Lease-based job queue and progress | one active job per website (partial unique index) |
| `api_keys` | SHA-256 of the key (never the key itself), prefix and last four characters, allowed origins | unique `key_hash` |
| `conversations`, `messages` | Widget and playground chats, with sources and actions embedded | unique `(conversation_id, sequence)` |
| `usage_events` | One row per public API call: status, visitor, IP, origin, latency, cache hit; for failures also `failure_reason`, `http_status`, `failure_detail` | TTL `USAGE_EVENT_RETENTION_DAYS`; partial indexes on failures |
| `visitor_blocks` | Blocked visitor IDs and IPs per site | unique `(website_id, type, value)` |
| `unanswered_questions` | Questions the chatbot could not answer: status, count, last reply | unique `(website_id, question_key)` |
| `trained_answers` | Owner-written answers with their example questions (authoritative; Qdrant holds only question vectors, `source_type="answer"`) | `(website_id, question_keys)` |
| `data_sources` | Owner databases/uploads: kind, linked `website_ids`, chosen datasets, encrypted `secret`, sync status and lease (it is its own sync queue) | indexes on owner, `website_ids`, sync claim |

### Qdrant

There is one collection per embedding model (`website_chunks_<model>_<dim>`). `website_id` is a
tenant payload index, and **every search and delete is filtered by `website_id`**. Point IDs are
`uuid5(website_id:page_id:content_hash:chunk_index)`, so re-indexing is idempotent.

### Incremental indexing and jobs

Unchanged pages (same `content_hash`) are skipped. Changed pages are re-embedded and their old
points deleted. Pages that disappeared are removed. Workers claim jobs atomically, renew a lease
while they run, and retry with exponential backoff up to `JOB_MAX_ATTEMPTS`. A crashed worker's
job is reclaimed once its lease expires. If a single page fails, the job ends
`PARTIALLY_COMPLETED`. If the embedding or vector service is down, the job is retried and then
marked failed.

## 6. Security model

* **Tenant isolation.** The public API derives the website from the API key, never from the
  request. Conversations are additionally bound to the website and to the `visitor_id`.
  Dashboard routes return 404 for websites the caller does not own; admins bypass this check.
* **SSRF.** Website URLs and every crawl request go through a guarded transport. It resolves DNS
  itself and requires *all* resolved addresses to be public; private, loopback, link-local,
  CGNAT, metadata, multicast and reserved IPv4 and IPv6 ranges are refused. It then connects to
  the validated IP. Every redirect hop is re-validated, and only ports 80 and 443 and the http(s)
  schemes are allowed.
* **Prompt injection.** Crawled text goes into delimited, untrusted blocks, and any delimiter
  tags inside it are neutralised so page text cannot close the block. The model can only
  *reference* contacts and pages by ID (`C1`, `P2`); the backend builds the `tel:`, `mailto:`,
  `wa.me` and page URLs from verified database rows, and only for pages on the site itself.
  Phone numbers, emails and URLs that the model writes into the answer text are redacted unless
  they belong to the site. The model's own output can never introduce a `javascript:` or `data:`
  link.
* **Abuse.** There are rate limits per visitor, per IP and per key; owner-managed visitor and IP
  blocks; admin suspension of websites; and admin disabling of accounts. Every rejected call is
  recorded in `usage_events`, so it shows up in analytics.
* **Keys.** Keys are 256-bit random values, stored only as a SHA-256 hash. The full key is shown
  once, and keys can be rotated or revoked.

## 7. Running it

```bash
ollama pull qwen3 && ollama pull nomic-embed-text   # once, about 5.5 GB
make infra-up        # Redis, Qdrant, MongoDB (host port 27018) in Docker
make dev             # API on :8000
make worker          # crawler/indexer (separate terminal)
# or everything in Docker:  docker compose up --build
```

The tests use a real MongoDB, an in-memory Qdrant and deterministic fake LLM and embedding
providers (`tests/fakes.py`), so they need neither Ollama nor network access: `make test`.
