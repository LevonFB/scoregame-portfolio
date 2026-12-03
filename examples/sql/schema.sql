-- Simplified demo schema (SQLite dialect). This is NOT the production schema.
-- Timestamps are unix seconds stored as INTEGER.

PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id           INTEGER PRIMARY KEY,
  display_name TEXT    NOT NULL,
  created_at   INTEGER NOT NULL
);

CREATE TABLE matches (
  id         TEXT    PRIMARY KEY,
  home_team  TEXT    NOT NULL,
  away_team  TEXT    NOT NULL,
  kickoff_at INTEGER NOT NULL,
  status     TEXT    NOT NULL CHECK (status IN ('scheduled', 'live', 'finished', 'postponed')),
  home_score INTEGER,
  away_score INTEGER,
  -- 'manual' rows were corrected by hand and must not be overwritten by the sync job
  source     TEXT    NOT NULL DEFAULT 'provider' CHECK (source IN ('provider', 'manual')),
  updated_at INTEGER NOT NULL
);

CREATE TABLE predictions (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  match_id   TEXT    NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
  home       INTEGER NOT NULL CHECK (home BETWEEN 0 AND 20),
  away       INTEGER NOT NULL CHECK (away BETWEEN 0 AND 20),
  -- filled in after the match is finished; NULL until then
  points     INTEGER,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, match_id)
);

CREATE INDEX idx_matches_kickoff ON matches (kickoff_at);
CREATE INDEX idx_predictions_match ON predictions (match_id);
