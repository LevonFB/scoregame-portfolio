# API Design

The backend exposes a JSON REST API used by the Mini App, the admin panel and the bot. Real endpoints are private; this page describes the conventions. A runnable demo is in [`examples/src/api-handler.ts`](../examples/src/api-handler.ts).

## Conventions

- **Resources and methods.** `GET` reads data, `POST`/`PUT` change it, `DELETE` removes it. Paths are grouped by resource (matches, predictions, leagues, leaderboards, profile).
- **One response envelope.**

  ```json
  { "ok": true, "matches": [] }
  { "ok": false, "error": { "code": "bad_request", "message": "Validation failed" } }
  ```

  The frontend checks `ok` in one shared helper, so every screen handles errors the same way.
- **Status codes that mean something:** 400 invalid input, 401 not authenticated, 403 not allowed, 404 not found, 409 conflict with current state (e.g. the match already started), 429 too many requests, 500 unexpected error.
- **Validation at the boundary.** Request bodies are checked before any database work: types, ranges, string lengths.
- **Idempotent writes.** Saving the same prediction twice, or retrying a purchase or reward request, does not create duplicates.
- **No internal details in errors.** Unexpected exceptions are logged on the server; the client gets a generic message.
- **Caching headers.** Personal data is sent with `Cache-Control: no-store`; public static assets are cached.
- **Authentication** happens on the server for every request using the user identity provided by the Telegram Mini App platform. Implementation details are intentionally not published.

## Example (demo API)

```http
POST /demo/predictions
Content-Type: application/json

{ "matchId": "m1", "home": 2, "away": 1 }
```

| Situation | Status | `error.code` |
|---|---|---|
| Saved | 200 | — |
| Body is not JSON / fails validation | 400 | `bad_request` |
| No user | 401 | `unauthorized` |
| Unknown match | 404 | `not_found` |
| Match already started | 409 | `conflict` |
| Unexpected exception | 500 | `internal_error` |
