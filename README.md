# ScoreGame — Football Predictions Telegram Mini App

A live football score prediction game that runs inside Telegram as a Mini App. I designed, built and maintain it as a personal project: frontend, backend, database, integrations and deployment.

> **Repository scope:** the production source code is private. This repository is a technical portfolio: it describes the architecture and engineering decisions, shows real screenshots (taken with synthetic demo data), and contains small, self-contained code examples written separately for this portfolio.

## Project Overview

Every day the app selects a few football matches. Players predict exact scores before kickoff, earn points when results come in, and compete in global and private league tables. Match data is updated automatically from external sports data APIs; a Telegram bot sends reminders and daily summaries.

The project is in production with real users. Most of my work now is the full product cycle: new features, database migrations, fixing bugs reported by players, and keeping scheduled jobs and integrations reliable.

## Live Application

- Telegram bot / Mini App: https://t.me/scoregameee_bot
- Web domain: https://scoregameee.online

## Key Features

- Daily matches with exact-score predictions and a deadline at kickoff
- Automatic result updates and point calculation after matches finish
- Leaderboards by day, week, season and all time
- Private leagues with their own tables
- Season-long predictions and a weekly challenge
- Daily and weekly tasks, achievements and in-app rewards
- Telegram bot: match reminders, daily summaries, deep links into the app
- Admin tools for content and manual corrections (not shown here)

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | Next.js (App Router, static export), React, TypeScript, CSS Modules, Telegram Mini App SDK |
| Backend | TypeScript on Cloudflare Workers (REST API, Telegram bot) |
| Database | Cloudflare D1 (SQLite), SQL migrations |
| Automation | Cloudflare Cron Triggers, background tasks, feature flags |
| Integrations | External sports data REST APIs, Telegram Bot API, image CDN |
| Testing | Vitest (unit and integration tests), Playwright (UI end-to-end tests with a mocked API), Node.js test runner (API end-to-end checks) |
| Tooling | Git, pnpm / npm, Wrangler CLI, ESLint, TypeScript compiler, Node.js for scripts and tests |

## System Architecture

```mermaid
flowchart LR
    User([Player]) --> TG[Telegram app]
    TG -- opens Mini App --> FE[Frontend Worker<br/>static Next.js build]
    FE -- API requests --> API[API Worker<br/>TypeScript REST API]
    API --> DB[(Cloudflare D1<br/>SQLite)]
    API --> EXT[External Sports<br/>Data APIs]
    CRON[Scheduled Tasks<br/>Cron Triggers] --> API
    CRON --> BOT[Bot Worker]
    BOT --> DB
    BOT --> TGAPI[Telegram Bot API]
    TGAPI --> TG
```

The system has four separately deployed parts: a static frontend, a worker that serves it and forwards API calls, the main API worker, and the bot worker. Details: [docs/architecture.md](docs/architecture.md).

## Frontend Development

- Next.js with `output: "export"`: the UI is a static build served from the edge, so there is no server rendering to scale.
- React components for match cards, score input, leaderboards, leagues, profile and tasks.
- Styling with CSS Modules and global CSS; layout adapts to different phone widths and to the user's Telegram theme (light/dark colors come from Telegram).
- One shared fetch helper for all API calls, with consistent error handling.
- Telegram Mini App SDK for user context, theme, haptics and navigation buttons.

## Backend & REST APIs

- REST API in TypeScript on Cloudflare Workers, JSON responses with a consistent `{ ok, ... }` / `{ ok: false, error }` shape.
- Input validation at the API boundary; clear HTTP status codes (400, 401, 403, 404, 409, 429, 500).
- Idempotent write operations (repeating a request does not duplicate data or rewards).
- Structured JSON logs; sensitive values are stripped before logging.
- Server-side authentication based on Telegram Mini App user data (details intentionally omitted).

More: [docs/api-design.md](docs/api-design.md).

## Database Design

- Cloudflare D1 (SQLite) shared by the API and bot workers.
- Schema changes only through numbered SQL migrations (165 migration files so far), applied in order.
- Unique keys and `ON CONFLICT` upserts for safe repeated writes; indexes for the most frequent queries.
- Aggregated tables for leaderboards, so reads stay cheap when many players open the app at once.

A simplified demo schema (not the production one): [docs/database-design.md](docs/database-design.md).

## External API Integrations

- External sports data REST APIs: fixtures, live scores, match events. Responses are normalized into one internal match format.
- Timeouts on every outbound request, careful handling of rate limits (HTTP 429) and provider outages.
- Manual score corrections always take priority over provider data.
- Telegram Bot API for messages and notifications; an image CDN for user-uploaded images.

## Automation & Scheduled Tasks

- Cron Triggers run the data sync (every few minutes), the daily reset, and periodic maintenance jobs.
- The bot worker has its own schedule for match reminders.
- Jobs use a lock so two runs never process the same work, and are safe to re-run after a failure.
- New background features are released behind feature flags and enabled gradually.

More: [docs/automation.md](docs/automation.md).

## Testing & Reliability

What exists in the private repository (counted as files, not as a pass rate):

- 69 Vitest unit test files for business modules (leaderboards, data import rules, scheduling helpers, etc.)
- 33 Vitest integration test files that run against a local D1 database
- Playwright end-to-end tests that open the UI with a stubbed Telegram environment and a mocked API
- Node.js test-runner scripts for end-to-end API checks

Reliability practices: idempotent writes, job locks, timeouts and retries on outbound calls, structured logs, a maintenance mode, and feature flags for risky changes.

## Code Examples

[`examples/`](examples/) contains **simplified demo implementations written specifically for this portfolio**. They use synthetic data, do not connect to any real service and are not production code.

| Example | Shows |
|---|---|
| [`api-handler.ts`](examples/src/api-handler.ts) + [`validation.ts`](examples/src/validation.ts) | REST handler on the Fetch API, validation, typed errors |
| [`sports-data-client.ts`](examples/src/sports-data-client.ts) | External API client with timeout, retries, backoff, normalization |
| [`schema.sql`](examples/sql/schema.sql) + [`queries.sql`](examples/sql/queries.sql) | Relational schema, JOIN, aggregates, window function, upserts |
| [`scheduled-sync.ts`](examples/src/scheduled-sync.ts) | Scheduled background job with a lock and idempotent updates |
| [`ScorePicker.tsx`](examples/src/web/ScorePicker.tsx) | Responsive React component with CSS Modules |
| [`tests/`](examples/tests/) | Vitest unit tests for all of the above |

```bash
cd examples
pnpm install     # or: npm install
pnpm check       # TypeScript check + tests (Node.js 22.5+ for the built-in SQLite module)
```

## Screenshots

Taken from the current production build running locally, with a mocked API and synthetic demo data (no real users). Remote icons were not loaded during capture.

| Home | Matches of the day | Score input |
|---|---|---|
| ![Home](screenshots/01-home.png) | ![Matches](screenshots/02-matches-of-the-day.png) | ![Score input](screenshots/03-score-prediction.png) |

| Leaderboard | Leagues | Small screen (320 px) |
|---|---|---|
| ![Leaderboard](screenshots/04-leaderboard.png) | ![Leagues](screenshots/05-leagues.png) | ![Small screen](screenshots/06-responsive-small-screen.png) |

The interface language is Russian, as the app is built for a Russian-speaking audience.

## What I Would Improve Next

- The main API module grew large over time. New features already live in separate modules with their own tests; older code is being moved out the same way.
- The project uses two package managers (pnpm and npm) for historical reasons; I plan to unify them.
- Earlier tables mix several timestamp formats; new tables follow one rule (unix seconds).

## Repository Scope

- Included: documentation, architecture diagram, screenshots with synthetic data, independent code examples.
- Not included: production source code, configuration, database schema and data, admin tools, security details, game balance rules.
