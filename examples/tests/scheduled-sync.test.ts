import { describe, expect, it } from "vitest";
import { createMemoryLock, runScheduledSync, type MatchRepository } from "../src/scheduled-sync";
import type { SportsDataClient } from "../src/sports-data-client";
import type { Match } from "../src/types";

const NOW = 1_800_000_000;
const match = (id: string, homeScore: number | null): Match => ({
  id, homeTeam: "Red FC", awayTeam: "Blue United", kickoffAt: NOW, status: "finished", homeScore, awayScore: 0,
});

function memoryRepo(initial: Array<Match & { source: "provider" | "manual" }> = []) {
  const rows = new Map(initial.map((m) => [m.id, m]));
  const repo: MatchRepository = {
    async get(id) { return rows.get(id) ?? null; },
    async upsert(m) { rows.set(m.id, { ...m, source: "provider" }); },
  };
  return { repo, rows };
}

const clientReturning = (matches: Match[]): SportsDataClient => ({ getFixtures: async () => matches });

describe("runScheduledSync", () => {
  it("upserts provider data and is idempotent", async () => {
    const { repo, rows } = memoryRepo();
    const deps = { client: clientReturning([match("a", 1), match("b", 2)]), repo, lock: createMemoryLock(), date: "2026-01-10", nowSeconds: NOW };
    expect(await runScheduledSync(deps)).toMatchObject({ status: "done", fetched: 2, updated: 2 });
    await runScheduledSync(deps);
    expect(rows.size).toBe(2);
  });

  it("never overwrites a manually corrected match", async () => {
    const { repo, rows } = memoryRepo([{ ...match("a", 3), source: "manual" }]);
    const result = await runScheduledSync({ client: clientReturning([match("a", 1)]), repo, lock: createMemoryLock(), date: "2026-01-10", nowSeconds: NOW });
    expect(result).toMatchObject({ updated: 0, skippedManual: 1 });
    expect(rows.get("a")?.homeScore).toBe(3);
  });

  it("skips the run while another one holds the lock", async () => {
    const lock = createMemoryLock();
    await lock.tryAcquire("sync:2026-01-10", 300, NOW);
    const result = await runScheduledSync({ client: clientReturning([]), repo: memoryRepo().repo, lock, date: "2026-01-10", nowSeconds: NOW });
    expect(result.status).toBe("skipped_locked");
  });

  it("reports a failure and releases the lock", async () => {
    const lock = createMemoryLock();
    const failing: SportsDataClient = { getFixtures: async () => { throw new Error("upstream down"); } };
    const result = await runScheduledSync({ client: failing, repo: memoryRepo().repo, lock, date: "2026-01-10", nowSeconds: NOW });
    expect(result).toMatchObject({ status: "failed", error: "upstream down" });
    expect(await lock.tryAcquire("sync:2026-01-10", 300, NOW)).toBe(true);
  });
});
