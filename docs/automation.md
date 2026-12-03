# Automation & Scheduled Tasks

Much of ScoreGame runs without manual work: match data, results, points, leaderboards and reminders are all updated by scheduled jobs on Cloudflare Cron Triggers.

## What runs automatically

| Job | Frequency (approximate) | What it does |
|---|---|---|
| Match data sync | every few minutes | Fetches fixtures and live scores from external sports data APIs, normalizes them and updates matches |
| Result processing | after matches finish | Calculates points for predictions and refreshes leaderboard totals |
| Daily reset | once a day | Opens the next game day; uses Moscow time, because the game day is defined in that time zone |
| Periodic maintenance | periodically | Weekly summaries and other background work, each part behind a feature flag |
| Bot reminders | every few minutes | Sends reminders before deadlines to players who enabled them |

## How the jobs are kept safe

- **Locks.** A job first claims a lock row with an expiry time. A second run that starts while the first is active exits immediately; a crashed run does not block forever because the lock expires.
- **Idempotency.** Jobs use upserts and "already done" checks, so running a job twice gives the same result. This makes it safe to retry after a failure.
- **Manual corrections win.** If a result was corrected by hand, provider sync never overwrites it.
- **Timeouts and limits.** Every outbound request has a timeout; rate-limit responses (HTTP 429) and provider outages are handled without failing the whole run.
- **Feature flags.** New background features ship disabled and are enabled after checking their behavior in production.
- **Structured logs.** Each job writes one JSON log line with its result, which makes problems easy to find.
- **Time zones.** Day boundaries are calculated explicitly in the product time zone, because date bugs here would silently shift daily results.

A simplified runnable version of the sync job is in [`examples/src/scheduled-sync.ts`](../examples/src/scheduled-sync.ts).
