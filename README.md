# Your Bot — User panel

The signed-in panel of the Your Bot platform. A website owner adds their site, watches it
being crawled and indexed live, creates an API key, tests the
chatbot in a playground, reads visitor conversations, follows usage analytics, sees why calls failed
and how to fix them, and blocks abusive visitors.

The backend (FastAPI, separate repository) is the source of truth. Its contract is pinned in
[`docs/backend/openapi.json`](./docs/backend/openapi.json) and
[`docs/backend/realtime.md`](./docs/backend/realtime.md). The admin panel is a separate project.

## Features

| Area            | What the owner can do                                                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account         | Sign up, sign in with a 6-digit code sent by email (no password), sign out, edit the profile                                                                           |
| Websites        | List, add (with advanced crawl settings), edit settings, delete; **Refresh** re-crawls and clears cached answers, with the cooldown shown as a countdown               |
| Behavior        | Reply rules in plain language, contact details the chatbot must not share, and up to 4 starter questions                                                               |
| Dashboard       | Setup checklist until the chat is live, status, usage, recent conversations and questions the chatbot could not answer                                                 |
| Improve answers | Unanswered questions to answer or ignore, and the answers you taught                                                                                                   |
| Install         | Name, welcome message, color, theme and position with a preview; the code to paste, steps per website builder, and a check that it works. The look is part of the code |
| Indexing        | Live progress bar and stage, job history, per-page errors; pages and the contacts the bot may offer                                                                    |
| API keys        | Create (key **shown once**), edit allowed origins, pause, rotate, revoke                                                                                               |
| Playground      | Streamed answers (SSE over POST), action buttons, sources, suggested questions, found-on-website and cached badges                                                     |
| Explain answer  | Playground toggle: one test question with checks, a walkthrough, the answer, retrieved passages (scores, sent to AI, cited), model output and timings                  |
| Chatbot health  | Overview card: working / needs attention / not working, every check with its fix hint and a link to the screen that fixes it; re-checks on live changes                |
| Data sources    | Connect PostgreSQL, MySQL or MongoDB, or upload a .sqlite/.csv/.json backup; choose tables and columns, link websites, schedule syncs, live sync status                |
| Conversations   | Visitor chats and playground tests, thread view, delete                                                                                                                |
| Analytics       | Usage tiles, daily requests and visitors chart (with a table view), top visitors with block / unblock                                                                  |
| Failures        | Failure rate, daily failures, one card per reason with what to do (reasons the owner can fix first), filterable table of failed calls with block actions               |
| Blocked         | Block a visitor ID or IP address, unblock                                                                                                                              |

Everything updates live over one WebSocket per session; a small indicator in the header shows
whether it is live or reconnecting (screens fall back to polling while it is down).

## Technology Stack

- **Core:** React 19, TypeScript (strict mode), Vite
- **Routing:** React Router DOM v7 (lazy-loaded routes, route guards)
- **UI & Styling:** Ant Design v6 + Tailwind CSS v4 (synchronized design tokens, light/dark themes), Lucide icons, CSS animations
- **State Management:** TanStack Query v5 (server state) + Zustand v5 (minimal client/UI state)
- **Networking & Validation:** Axios (interceptors, single-flight token refresh, error normalization), `fetch` streaming for SSE, native WebSocket, React Hook Form, Zod v4, DOMPurify, Day.js, Sonner
- **Data Visualization:** Recharts
- **Tooling & Testing:** ESLint, Oxlint, Prettier, Husky, lint-staged, Vitest, React Testing Library, MSW, Playwright, Rollup Visualizer

## Prerequisites

- **Node.js:** >= 22.0.0 (LTS recommended)
- **npm:** >= 10.0.0
- The chatbot backend, running locally or reachable over the network (see below)

## Quick Start

```bash
npm install
cp .env.example .env.development   # then adjust VITE_API_BASE_URL if needed
npm run dev                        # http://localhost:5173
```

### Environment variables

Validated at startup in `src/config/env.config.ts` (Zod). All `VITE_*` values are embedded in the
client bundle, so **never put secrets in them**.

| Variable                   | Default                        | Meaning                                                                                                        |
| -------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`        | `http://localhost:8000/api/v1` | REST base URL including `/api/v1`. The realtime socket URL is derived from it (`http` → `ws`, `https` → `wss`) |
| `VITE_API_TIMEOUT_MS`      | `15000`                        | Request timeout                                                                                                |
| `VITE_APP_NAME`            | `Your Bot`                     | Display name                                                                                                   |
| `VITE_APP_VERSION`         | `1.0.0`                        | Version shown in the footer                                                                                    |
| `VITE_APP_ENV`             | `development`                  | `development` \| `staging` \| `production` \| `test`                                                           |
| `VITE_ENABLE_REGISTRATION` | `true`                         | Show sign-up                                                                                                   |
| `VITE_ENABLE_DEVTOOLS`     | `false`                        | TanStack Query devtools                                                                                        |

## Running Against the Backend

1. In the backend repository, start the infrastructure, the API and the worker (three terminals):

   ```bash
   make infra-up   # Redis, Qdrant and MongoDB in Docker (Docker must be running)
   make dev        # API on http://localhost:8000
   make worker     # crawl and index worker
   ```

2. Allow this app's origins in the backend's `ALLOWED_CORS_ORIGINS`, then restart the API. It
   is checked for REST **and** for the WebSocket handshake (a refused origin closes the socket
   before it opens):

   ```env
   ALLOWED_CORS_ORIGINS=http://localhost:5173,http://localhost:4173,https://yourbot-84ll.vercel.app
   ```

   Use only the origins served by that backend. Development uses port 5173 and preview
   and Playwright use 4173. Production uses `https://yourbot-84ll.vercel.app` without a
   trailing slash. Each preview hostname or alternate port needs its own exact entry.

3. Check that the backend is fully up. Every check must be `healthy`; with Redis or the vector
   store down, indexing never finishes and the playground cannot answer:

   ```bash
   curl http://localhost:8000/api/v1/health/readiness
   ```

4. Run `npm run dev`, sign up, and add a small public website. Indexing takes about 20 seconds per
   15 pages. Private, local and invalid addresses are refused by the backend (`UNSAFE_URL`).

Notes:

- Interactive API docs: <http://localhost:8000/docs>.
- Live indexing progress needs `REDIS_ENABLED=true` on the backend: the worker publishes its
  progress through Redis.
- Reloading a protected URL restores the session from a host-only HttpOnly cookie.
  See [deployment checks](docs/API_GUIDELINES.md#browser-sessions).

## Available Commands

| Command                 | Description                                                            |
| ----------------------- | ---------------------------------------------------------------------- |
| `npm run dev`           | Start Vite development server                                          |
| `npm run build`         | Type-check and build production bundle into `dist/`                    |
| `npm run preview`       | Preview production build locally                                       |
| `npm run lint`          | Run Oxlint followed by ESLint                                          |
| `npm run lint:fix`      | Auto-fix lint issues with Oxlint and ESLint                            |
| `npm run format`        | Format codebase with Prettier                                          |
| `npm run format:check`  | Verify formatting with Prettier                                        |
| `npm run type-check`    | Run TypeScript compiler checks (`tsc --noEmit`)                        |
| `npm run test`          | Run Vitest unit & integration tests once                               |
| `npm run test:watch`    | Run Vitest in watch mode                                               |
| `npm run test:coverage` | Run Vitest with V8 coverage report                                     |
| `npm run test:e2e`      | Run Playwright end-to-end tests                                        |
| `npm run analyze`       | Build production bundle and generate `stats.html` bundle visualization |

## Project Architecture & Folder Responsibilities

```text
src/
├── app/          # Application root, providers, router, and top-level error pages
├── assets/       # Static images, brand icons, and font declarations
├── components/   # Reusable, feature-agnostic UI, form, feedback, layout, and data-display primitives
├── config/       # Validated environment config, app config, query defaults, navigation config
├── constants/    # Centralized route paths, API endpoints, storage keys, roles, and permissions
├── features/     # Domain modules: auth, account, websites, api-keys, chat, analytics, failures, blocks, dashboard, install, training
├── hooks/        # Shared reusable React hooks
├── layouts/      # Feature-independent page shells (MainLayout, AuthLayout, DashboardLayout, MinimalLayout)
├── lib/          # Configured third-party singletons (axios, query-client, cn utility)
├── services/     # Cross-cutting services (in-memory tokens, realtime socket, SSE parser, toasts)
├── stores/       # Modular Zustand stores (auth session state, theme, UI chrome)
├── styles/       # Design tokens (variables.css), theme overrides (theme.css), Tailwind v4 entry (globals.css)
├── types/        # Shared TypeScript interfaces and generic API/common types
├── utils/        # Pure helper functions (date formatting, error normalization, HTML sanitization, storage)
└── validations/  # Shared Zod field schemas
```

## Routing Conventions

- All route paths live in `src/constants/route.constants.ts` (`ROUTES`). Never hardcode route strings in components.
- Pages are lazy-loaded via `src/app/router/routes.ts` and wrapped in `<ErrorBoundary>` + `<Suspense>`.
- Access control is enforced declaratively with `<ProtectedRoute>` (roles & permissions) and `<PublicOnlyRoute>`.

## API Integration Guidelines

- Never call `axios` or `fetch` inside UI components.
- Create typed service functions inside `src/features/<feature>/api/` and wrap them with TanStack Query hooks in `src/features/<feature>/hooks/`.
- Endpoints are centralized in `src/constants/api.constants.ts`.
- See [docs/API_GUIDELINES.md](./docs/API_GUIDELINES.md) for details on token refresh, error normalization, and security.

## State Management Guidelines

- **Server state** belongs strictly in **TanStack Query**. Never duplicate fetched server records in Zustand.
- **Global client state** belongs in **Zustand** (`src/stores/`) only when shared across distant components (auth session user/status, theme mode, sidebar state).
- **Local UI state** stays inside components via `useState` / `useReducer`.

## Component Development Guidelines

- Wrap Ant Design components only when adding shared styling, defaults, or domain abstraction.
- Keep components focused on one responsibility and connect forms using `FormField` / `FormInput` + React Hook Form + Zod.
- See [docs/COMPONENT_GUIDELINES.md](./docs/COMPONENT_GUIDELINES.md).

## Testing

- **Unit & component tests:** Vitest + React Testing Library + User Event (`tests/unit`, `tests/components`).
- **Integration tests:** Vitest + MSW against the backend's response shapes (`tests/integration`):
  auth refresh single-flight, the realtime client and cache wiring, every website tab, the API key
  "shown once" modal, the playground stream, conversations, analytics, failures and blocking.
- **End-to-end tests:** Playwright (`tests/e2e`). Run `npx playwright install chromium` once.
  - `npm run test:e2e` runs the smoke tests, which need no backend.
  - The happy path (sign up → add website → live progress → create an API key → playground
    answer) runs against a real backend when you give it a small public site to crawl. It signs up a
    new `e2e-<timestamp>@example.com` account each run and deletes its website at the end:

    ```bash
    E2E_SITE_URL=https://your-small-site.example npm run test:e2e
    # optional: E2E_INDEXING_TIMEOUT_MS=600000 (default 8 minutes)
    ```

## Security

- The access token lives in memory. Concurrent 401s share a refresh and Web Locks
  serialize cookie rotation across tabs when supported.
- An API key is shown once, from component state only. It is never stored, cached after the modal
  closes, logged or put in a URL.
- Bot text is rendered as plain text, never as HTML. Action links are rendered only when their
  scheme is `https:`, `http:`, `tel:` or `mailto:`; failed-call origins are shown as text.
- Database passwords and connection strings exist only in the form while it is open: they are
  masked, never offered to the password manager, wiped after a successful save, and the mutations
  that carry them are dropped from the query cache as soon as the form closes. Only the backend's
  `connection.display` is shown afterwards. Preview rows, excerpts, raw model output and file
  names are shown as plain text; database records never get a link.
- No tokens, keys or personal data in logs, URLs or error reports; error dialogs show the backend
  `request_id` for support.

## Coding Conventions

- Strict TypeScript (`strict: true`, no `any`, no `@ts-ignore`).
- Deterministic import sorting enforced by `eslint-plugin-simple-import-sort`.
- Dual-engine linting (`oxlint` + `eslint`) and `prettier` formatting enforced via Husky `pre-commit`.
- Conventional Commits enforced via Husky `commit-msg`.

## Deployment Instructions

1. Set `VITE_API_BASE_URL` to the backend (`https://…/api/v1`) and add the panel's origin to the
   backend's `ALLOWED_CORS_ORIGINS`.
2. Run quality gates:

   ```bash
   npm run format:check && npm run lint && npm run type-check && npm run test && npm run build
   ```

3. Deploy the static `dist/` output to your CDN, object storage, or reverse proxy (Nginx, Cloudflare Pages, Netlify, Vercel) with SPA fallback routing to `index.html` and strict security headers (`Content-Security-Policy` allowing `connect-src` to the API and its `wss:` socket, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).

For deeper architectural details, read:

- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/API_GUIDELINES.md](./docs/API_GUIDELINES.md)
- [docs/COMPONENT_GUIDELINES.md](./docs/COMPONENT_GUIDELINES.md)
- [docs/CONTRIBUTING.md](./docs/CONTRIBUTING.md)
- Backend contract: [docs/backend/openapi.json](./docs/backend/openapi.json), [docs/backend/realtime.md](./docs/backend/realtime.md)

# yourbot
