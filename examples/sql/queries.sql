-- Demo queries for sql/schema.sql. Each query starts with a "-- name:" line
-- so the test can load them one by one. Parameters use the ? placeholder.

-- name: upsert_prediction
-- Insert or update a user's prediction (idempotent).
INSERT INTO predictions (user_id, match_id, home, away, created_at)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT (user_id, match_id) DO UPDATE SET
  home = excluded.home,
  away = excluded.away;

-- name: upsert_match_from_provider
-- Provider data updates a match unless it was corrected manually.
INSERT INTO matches (id, home_team, away_team, kickoff_at, status, home_score, away_score, updated_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT (id) DO UPDATE SET
  status     = excluded.status,
  home_score = excluded.home_score,
  away_score = excluded.away_score,
  kickoff_at = excluded.kickoff_at,
  updated_at = excluded.updated_at
WHERE matches.source <> 'manual';

-- name: matches_with_prediction_count
-- LEFT JOIN keeps matches that nobody has predicted yet.
SELECT m.id,
       m.home_team,
       m.away_team,
       COUNT(p.user_id) AS predictions
FROM matches m
LEFT JOIN predictions p ON p.match_id = m.id
WHERE m.kickoff_at BETWEEN ? AND ?
GROUP BY m.id
ORDER BY m.kickoff_at;

-- name: leaderboard
-- Total points per user with rank; equal totals share the same rank.
SELECT u.id,
       u.display_name,
       COALESCE(SUM(p.points), 0)                           AS total_points,
       COUNT(p.points)                                       AS scored_predictions,
       RANK() OVER (ORDER BY COALESCE(SUM(p.points), 0) DESC) AS position
FROM users u
LEFT JOIN predictions p ON p.user_id = u.id
GROUP BY u.id
ORDER BY position, u.display_name
LIMIT ?;
