# Architecture

ScoreGame is split into four independently deployed parts that share one SQL database. All backend code is TypeScript running on Cloudflare Workers.

```mermaid
flowchart TB
    subgraph Client
        TG[Telegram app] --> MA[Mini App UI<br/>Next.js + React]
    end

    subgraph Cloudflare
        FE[Frontend Worker<br/>serves static files,<br/>forwards API calls]
        API[API Worker<br/>REST API + business logic]
        BOT[Bot Worker<br/>webhook + reminders]
        DB[(D1 / SQLite)]
        CRON[Cron Triggers]
    end

    EXT[External Sports Data APIs]
    TGAPI[Telegram Bot API]

    MA -- HTTPS --> FE
    FE -- internal call --> API
    API --> DB
    BOT --> DB
    API -- fetch fixtures, scores --> EXT
    CRON -- sync / daily jobs --> API
    CRON -- reminders --> BOT
    BOT --> TGAPI
    TGAPI -- updates --> BOT
```

## Components

| Component | Responsibility | Why this choice |
|---|---|---|
| **Mini App UI** | All screens: matches, predictions, leaderboards, leagues, profile, tasks | Next.js static export gives a fast, cacheable bundle; React components are reused across screens |
| **Frontend Worker** | Serves the static build and forwards API requests to the API worker | One public domain for UI and API, so no cross-origin setup is needed in the browser |
| **API Worker** | REST API, validation, scoring after results, leaderboards, tasks, admin operations, scheduled jobs | Workers start quickly, scale automatically and run close to users; no servers to maintain |
| **Bot Worker** | Telegram webhook, commands, reminders and daily summaries | Bot traffic and its schedule are isolated from the main API, so a bot problem does not affect the app |
| **D1 (SQLite)** | Single relational database for all data | Relational SQL with constraints and migrations, managed by the platform, cheap at this scale |
| **Cron Triggers** | Run sync, daily reset and reminder jobs | Built into the platform; the job code lives next to the API code and uses the same modules |
| **External Sports Data APIs** | Fixtures, live scores, match events | Data is normalized into one internal format, so the rest of the code does not depend on a provider |

## Request flow (example: saving a prediction)

1. The player changes a score in the Mini App and taps save.
2. The UI sends a JSON request through the shared fetch helper.
3. The frontend worker forwards it to the API worker.
4. The API worker authenticates the user, validates the body, checks that the match has not started, and upserts the prediction.
5. Related progress (tasks, achievements) is updated; the response returns the saved state.

## Main trade-offs

- **Static frontend + API on Workers** instead of a classic Node.js server: no server management and low cost, but every feature must fit the Workers runtime limits (CPU time per request, no long-running processes).
- **SQLite (D1)** instead of PostgreSQL: simple and cheap, but heavy reads must be designed carefully (indexes, pre-aggregated leaderboards, caching).
- **Several small workers** instead of one: independent deploys and failure isolation, at the cost of a little more configuration.
