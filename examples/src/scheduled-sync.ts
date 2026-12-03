// A background job that refreshes match data on a schedule.
//
// In a Cloudflare Worker this function would be called from the `scheduled`
// handler (Cron Trigger); in Node.js it could be called from node-cron.
// All dependencies are passed in, so the job is easy to test.
//
// Three rules keep it safe to run repeatedly:
//  1. Only one run at a time (a lock with an expiry, so a crashed run does not block forever).
//  2. Upserts, not inserts: running twice gives the same result (idempotent).
//  3. A manually corrected match is never overwritten by provider data.

import type { Match } from "./types";
import type { SportsDataClient } from "./sports-data-client";

export interface JobLock {
  /** Returns true if this caller now owns the lock. */
  tryAcquire(key: string, ttlSeconds: number, nowSeconds: number): Promise<boolean>;
  release(key: string): Promise<void>;
}

export interface MatchRepository {
  get(id: string): Promise<(Match & { source: "provider" | "manual" }) | null>;
  upsert(match: Match): Promise<void>;
}

export interface SyncResult {
  status: "done" | "skipped_locked" | "failed";
  fetched: number;
  updated: number;
  skippedManual: number;
  error?: string;
}

export async function runScheduledSync(deps: {
  client: SportsDataClient;
  repo: MatchRepository;
  lock: JobLock;
  date: string;
  nowSeconds: number;
}): Promise<SyncResult> {
  const { client, repo, lock, date, nowSeconds } = deps;
  const lockKey = `sync:${date}`;
  const result: SyncResult = { status: "done", fetched: 0, updated: 0, skippedManual: 0 };

  if (!(await lock.tryAcquire(lockKey, 300, nowSeconds))) {
    return { ...result, status: "skipped_locked" };
  }

  try {
    const matches = await client.getFixtures(date);
    result.fetched = matches.length;

    for (const match of matches) {
      const existing = await repo.get(match.id);
      if (existing?.source === "manual") {
        result.skippedManual++;
        continue;
      }
      await repo.upsert(match);
      result.updated++;
    }
    return result;
  } catch (err) {
    // A failed run is reported, not thrown: the next scheduled run will try again.
    return { ...result, status: "failed", error: err instanceof Error ? err.message : String(err) };
  } finally {
    await lock.release(lockKey);
  }
}

/** Simple in-memory lock used by the tests and local demos. */
export function createMemoryLock(): JobLock {
  const locks = new Map<string, number>(); // key -> expiresAt (unix seconds)
  return {
    async tryAcquire(key, ttlSeconds, nowSeconds) {
      const expiresAt = locks.get(key);
      if (expiresAt !== undefined && expiresAt > nowSeconds) return false;
      locks.set(key, nowSeconds + ttlSeconds);
      return true;
    },
    async release(key) {
      locks.delete(key);
    },
  };
}
