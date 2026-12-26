# Realtime sockets (user panel and admin panel)

There are two WebSocket endpoints. Each panel opens one global socket and updates only the screen
an event concerns, so no screen needs a manual refresh or polling.

| Socket | URL | Who | Receives |
|---|---|---|---|
| User | `wss://<api>/api/v1/ws/user` | any signed-in user | Events about **their own** websites, jobs, keys, conversations, traffic and failures |
| Admin | `wss://<api>/api/v1/ws/admin` | `admin` / `superuser` only | **Platform-wide** events, including admin-only detail |

An admin who also owns websites opens both sockets.

## Protocol

All frames are JSON text.

```text
client → {"type":"auth","token":"<access token>"}       must be the first frame, within 10 s
server → {"type":"ready","data":{"socket":"user","user_id":"…","token_expires_at":1767…,
                                 "heartbeat_seconds":25,"server_time":"…"}}
server → {"type":"<event>","data":{…},"id":"<unique>","ts":"<ISO time>"}   domain events (below)
server → {"type":"ping"}             every 25 s, no reply needed
client → {"type":"ping"}             optional; server replies {"type":"pong"}
client → {"type":"auth","token":"<new access token>"}   after a refresh; server replies {"type":"auth_ok"}
```

The token goes in the first message, not the URL, so it never appears in proxy or access logs.
Access tokens expire after 15 minutes. After refreshing over HTTP, send the new token on the open
socket. If you don't, the server closes the socket 30 seconds after the old token expires.

### Close codes

| Code | Meaning | What the client should do |
|---|---|---|
| 4401 | No auth, invalid token, or expired token | Refresh the token, then reconnect |
| 4403 | Wrong role, origin not allowed, or account disabled | Don't retry. Sign out if the account was disabled |
| 4429 | More than 10 sockets open for this account | Close duplicate tabs or connections |
| 4408 | Client read events too slowly | Reconnect and refetch the open screen |
| 1008 | Too many invalid frames | Fix the client |
| 1000/1001/1006/1011 | Normal close, server restart or network drop | Reconnect with backoff |

There is no replay. **After any reconnect, refetch the screen that is open**, because events sent
while you were disconnected are not resent.

## Events: user socket

The **Refresh** column says which screen to update. Payload objects use the same shapes as the
REST responses.

| Event | `data` | Refresh |
|---|---|---|
| `website.created` | `{website_id, website: WebsiteResponse}` | Websites list |
| `website.updated` | `{website_id, website}` (status, page, chunk and contact counts, suspension) | Website card and detail, status badge |
| `website.deleted` | `{website_id}` | Remove from the list; leave the detail screen |
| `job.updated` ⏱ | `{website_id, job: IndexingJobResponse}` (status, stage, crawled, processed and chunk counts) | Indexing progress bar |
| `job.finished` | `{website_id, job}` (`COMPLETED` / `PARTIALLY_COMPLETED` / `FAILED` / `CANCELLED`) | Progress screen, job history, toast |
| `api_key.created` / `api_key.updated` / `api_key.revoked` | `{website_id, key: ApiKeyResponse}`, never the secret | API keys screen |
| `conversation.created` | `{website_id, conversation: ConversationResponse}` | Conversations list (new visitor chat) |
| `unanswered_question.recorded` | `{website_id, question: UnansweredQuestionResponse}` | Unanswered questions list (new or asked again) |
| `conversation.updated` ⏱ | `{website_id, conversation}` (message count, last message time) | That conversation row; open thread: refetch messages |
| `analytics.changed` ⏱ | `{website_id, channel}` | Refetch the analytics and visitors screens if they are open |
| `failure.recorded` | `{website_id, failure: FailureEventOut}` (reason, title, hint, HTTP status, visitor, IP, origin) | Failures feed (prepend); refetch the failure summary |
| `block.created` / `block.deleted` | `{website_id, block: BlockResponse}` | Blocked visitors screen |
| `account.updated` | `{user_id, is_active}` | Account banner. If disabled, the socket is closed with 4403 |
| `data_source.created` | `{data_source_id, data_source: DataSourceResponse}` | Data sources list |
| `data_source.updated` ⏱ | `{data_source_id, data_source}` (status, `current_stage`, rows and chunk counts, `error_message`, links) | Data source card and detail, sync progress |
| `data_source.deleted` | `{data_source_id}` | Remove from the list |

⏱ = coalesced. High-frequency events are merged per item (per job, conversation, website or data source) and
delivered at most once per second, always with the latest state. Treat them as "current state",
not as a log.

## Events: admin socket

| Event | `data` | Refresh |
|---|---|---|
| `user.registered` | `{user: UserResponse}` | Users list, overview counters |
| `account.updated` | `{user_id, is_active}` | Users list row |
| `website.created` / `website.updated` / `website.deleted` | As above, plus `owner_id` | Websites list, overview, suspension state |
| `job.updated` ⏱ / `job.finished` | As above, for every tenant | Jobs screen, overview job counters |
| `api_key.created` / `api_key.updated` / `api_key.revoked` | As above | Overview "active keys" |
| `analytics.changed` ⏱ | `{website_id, channel}` | Usage, top websites, overview |
| `failure.recorded` | `{website_id, failure}`, with admin fields: `owner_id`, `api_key_id`, `user_agent`, `failure_detail`. `website_id` is `null` for unknown keys | Failures feed and summary |
| `data_source.created` / `data_source.updated` ⏱ / `data_source.deleted` | As on the user socket, plus `owner_id` | Data sources screen |

The admin socket does not receive conversation contents or block lists; those are private to
the owner.

## Client example (browser)

```js
export function connectRealtime({ url, getToken, onEvent, onReconnected }) {
  let ws, retry = 0, stopped = false;

  function open() {
    ws = new WebSocket(url);
    ws.onopen = async () => ws.send(JSON.stringify({ type: "auth", token: await getToken() }));
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "ready") { if (retry > 0) onReconnected?.(); retry = 0; return; }
      if (msg.type === "ping" || msg.type === "pong" || msg.type === "auth_ok") return;
      onEvent(msg);                       // { type, data, id, ts }
    };
    ws.onclose = (e) => {
      if (stopped || e.code === 4403) return;           // forbidden / account disabled
      const delay = Math.min(30000, 1000 * 2 ** retry++) + Math.random() * 500;
      setTimeout(open, delay);                          // 4401: getToken() should refresh first
    };
  }
  open();
  return {
    refreshToken: async () => ws?.readyState === 1 &&
      ws.send(JSON.stringify({ type: "auth", token: await getToken() })),
    close: () => { stopped = true; ws?.close(1000); },
  };
}

// user panel
const rt = connectRealtime({
  url: "wss://api.example.com/api/v1/ws/user",
  getToken: () => auth.accessToken(),                   // refreshes if close to expiry
  onReconnected: () => queryClient.invalidateQueries(),  // no replay: refetch the open screen
  onEvent: ({ type, data }) => {
    if (type === "job.updated") queryClient.setQueryData(["job", data.job.id], data.job);
    if (type.startsWith("website.")) queryClient.invalidateQueries({ queryKey: ["websites"] });
    if (type === "failure.recorded") queryClient.invalidateQueries({ queryKey: ["failures", data.website_id] });
    if (type === "analytics.changed") queryClient.invalidateQueries({ queryKey: ["analytics", data.website_id] });
  },
});
// call rt.refreshToken() right after your HTTP token refresh
```

## Deployment notes

* **Several API processes or servers need `REDIS_ENABLED=true`.** Events are fanned out through
  Redis pub/sub, so a socket on any process receives events emitted by any other process,
  including the separate indexing worker. Without Redis, delivery is in-process only, and
  indexing progress from the worker is not pushed.
* Channels are namespaced by `MONGODB_DATABASE` (`rt:<db>:user:<id>`, `rt:<db>:admin`).
  Redis pub/sub ignores database numbers, so this namespace is what stops two deployments that
  share a Redis server from seeing each other's events.
* Origins: browser sockets from origins outside `ALLOWED_CORS_ORIGINS` are refused during the
  handshake (HTTP 403). Non-browser clients send no Origin and still need a valid token.
* Reverse proxy (nginx): forward the upgrade headers (`proxy_http_version 1.1;`
  `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`) and set
  `proxy_read_timeout` above the 25 s heartbeat (for example, 75 s).
* Limits: 10 sockets per account per API process; at most 500 queued events per socket (slow
  clients are disconnected with 4408, never buffered without limit); frames from clients are
  capped at 8 KB.
