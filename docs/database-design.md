# Database Design

The production database is Cloudflare D1 (SQLite). Its real schema is private; the diagram below is a **simplified demo model** that shows the main relations of a prediction game.

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : makes
    MATCHES ||--o{ PREDICTIONS : "is predicted in"
    USERS ||--o{ LEAGUE_MEMBERS : joins
    LEAGUES ||--o{ LEAGUE_MEMBERS : has
    USERS ||--o{ SCORE_TOTALS : "has totals"

    USERS {
        int id PK
        text display_name
        int created_at
    }
    MATCHES {
        text id PK
        text home_team
        text away_team
        int kickoff_at
        text status
        int home_score
        int away_score
        text source "provider or manual"
    }
    PREDICTIONS {
        int user_id PK, FK
        text match_id PK, FK
        int home
        int away
        int points "NULL until finished"
    }
    LEAGUES {
        text id PK
        text name
        int owner_id FK
    }
    LEAGUE_MEMBERS {
        text league_id PK, FK
        int user_id PK, FK
    }
    SCORE_TOTALS {
        int user_id PK, FK
        text period PK "day / week / season"
        text period_key PK
        int points
    }
```

A runnable part of this model (users, matches, predictions) is in [`examples/sql/`](../examples/sql/).

## Principles used in the project

- **Migrations only.** Every schema change is a new numbered SQL file applied in order (165 migration files at the time of writing). Old migrations are never edited.
- **Composite primary keys** such as `(user_id, match_id)` make "one prediction per user per match" a database rule, not just an application check.
- **Upserts** (`INSERT ... ON CONFLICT DO UPDATE`) make writes safe to repeat, which matters for retries and scheduled jobs.
- **Pre-aggregated totals** for leaderboards: points are recalculated when results arrive, so opening a leaderboard reads a small table instead of summing all predictions.
- **Indexes for hot queries** (by match kickoff time, by user, by period).
- **Manual data wins:** a `source` flag protects manually corrected results from being overwritten by provider sync.
- **One timestamp format for new tables** (unix seconds). Mixing formats in older tables was a lesson learned.
- **Balance changes are recorded as transactions**, so every reward can be traced and repeated requests can be detected.
