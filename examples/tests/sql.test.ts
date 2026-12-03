// Runs the demo SQL against an in-memory SQLite database (built into Node.js 22.5+).
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";

const sqlDir = new URL("../sql/", import.meta.url);
const schema = readFileSync(new URL("schema.sql", sqlDir), "utf8");

// Split queries.sql into { name: sql } using the "-- name:" markers.
const queries = Object.fromEntries(
  readFileSync(new URL("queries.sql", sqlDir), "utf8")
    .split(/^-- name: /m)
    .slice(1)
    .map((chunk) => {
      const [name, ...rest] = chunk.split("\n");
      return [name.trim(), rest.join("\n").trim()];
    }),
);

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(schema);
  const user = db.prepare("INSERT INTO users (id, display_name, created_at) VALUES (?, ?, 0)");
  user.run(1, "Alex");
  user.run(2, "Sam");
  user.run(3, "Jordan");
  const m = db.prepare("INSERT INTO matches (id, home_team, away_team, kickoff_at, status, updated_at) VALUES (?, ?, ?, ?, 'scheduled', 0)");
  m.run("m1", "Red FC", "Blue United", 100);
  m.run("m2", "Green City", "Gold Town", 200);
  m.run("m3", "Silver Rovers", "Black Athletic", 300);
});

describe("demo SQL", () => {
  it("upserts a prediction instead of duplicating it", () => {
    const upsert = db.prepare(queries.upsert_prediction);
    upsert.run(1, "m1", 1, 0, 10);
    upsert.run(1, "m1", 3, 1, 11);
    expect(db.prepare("SELECT home, away FROM predictions").all()).toEqual([{ home: 3, away: 1 }]);
  });

  it("rejects invalid data with CHECK and FOREIGN KEY constraints", () => {
    const upsert = db.prepare(queries.upsert_prediction);
    expect(() => upsert.run(1, "m1", 99, 0, 10)).toThrow();
    expect(() => upsert.run(1, "missing-match", 1, 0, 10)).toThrow();
  });

  it("counts predictions per match with a LEFT JOIN", () => {
    const upsert = db.prepare(queries.upsert_prediction);
    upsert.run(1, "m1", 1, 0, 10);
    upsert.run(2, "m1", 2, 2, 10);
    const rows = db.prepare(queries.matches_with_prediction_count).all(0, 1000) as Array<{ id: string; predictions: number }>;
    expect(rows.map((r) => [r.id, r.predictions])).toEqual([["m1", 2], ["m2", 0], ["m3", 0]]);
  });

  it("builds a leaderboard where ties share a rank", () => {
    const insert = db.prepare("INSERT INTO predictions (user_id, match_id, home, away, points, created_at) VALUES (?, ?, 0, 0, ?, 0)");
    insert.run(1, "m1", 3);
    insert.run(1, "m2", 1);
    insert.run(2, "m1", 4);
    const rows = db.prepare(queries.leaderboard).all(10) as Array<{ display_name: string; total_points: number; position: number }>;
    expect(rows.map((r) => [r.display_name, r.total_points, r.position])).toEqual([
      ["Alex", 4, 1],
      ["Sam", 4, 1],
      ["Jordan", 0, 3],
    ]);
  });

  it("does not let provider data overwrite a manual correction", () => {
    db.prepare("UPDATE matches SET status = 'finished', home_score = 2, away_score = 0, source = 'manual' WHERE id = 'm1'").run();
    const upsert = db.prepare(queries.upsert_match_from_provider);
    upsert.run("m1", "Red FC", "Blue United", 100, "finished", 1, 1, 50);
    upsert.run("m2", "Green City", "Gold Town", 200, "finished", 0, 3, 50);
    const rows = db.prepare("SELECT id, home_score, away_score FROM matches WHERE id IN ('m1','m2') ORDER BY id").all();
    expect(rows).toEqual([
      { id: "m1", home_score: 2, away_score: 0 },
      { id: "m2", home_score: 0, away_score: 3 },
    ]);
  });
});
