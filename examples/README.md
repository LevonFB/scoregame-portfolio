# Code Examples

**These are simplified demo implementations written specifically for this portfolio.** They are not taken from the production ScoreGame code, use only synthetic data, and never call a real service or need API keys.

| File | What it demonstrates |
|---|---|
| `src/validation.ts` | Validating untrusted JSON input without libraries; returning all field errors at once |
| `src/api-handler.ts` | REST handler on the standard Fetch API (works in Cloudflare Workers and Node.js 18+): routing, status codes, one error format, idempotent upsert |
| `src/sports-data-client.ts` | Calling an external API: timeout, retries with exponential backoff, `Retry-After`, typed errors, normalizing the provider format |
| `src/scheduled-sync.ts` | Background job for a cron trigger: lock with expiry, idempotent updates, manual data is never overwritten |
| `sql/schema.sql`, `sql/queries.sql` | SQLite schema with constraints and indexes; upserts, `LEFT JOIN`, `GROUP BY`, `RANK()` window function |
| `src/web/ScorePicker.tsx` | Responsive React component with CSS Modules, accessible buttons, saving / error states |
| `tests/` | Vitest tests for every example (the SQL test runs the queries in an in-memory SQLite database) |

## Run

Requires Node.js 22.5+ (the SQL test uses the built-in `node:sqlite` module).

```bash
pnpm install      # or: npm install
pnpm typecheck    # tsc --noEmit
pnpm test         # vitest run
pnpm check        # both
```
