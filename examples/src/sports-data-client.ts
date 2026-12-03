// Client for an external sports data API (a fictional one).
// Shows: request timeout, retries with exponential backoff,
// Retry-After support, and mapping the provider format to our own type.
// `fetchFn` is injected, so tests use a fake and no network is needed.

import type { Match, MatchStatus } from "./types";

export class UpstreamError extends Error {
  constructor(message: string, readonly status: number | null, readonly retryable: boolean) {
    super(message);
    this.name = "UpstreamError";
  }
}

export interface ClientOptions {
  baseUrl: string;
  apiKey?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/** Provider response format (fictional). */
interface ProviderFixture {
  fixture_id: number;
  home: { name: string };
  away: { name: string };
  start_ts: number;
  state: "NS" | "LIVE" | "FT" | "PST";
  goals: { home: number | null; away: number | null };
}

const STATUS_MAP: Record<ProviderFixture["state"], MatchStatus> = {
  NS: "scheduled",
  LIVE: "live",
  FT: "finished",
  PST: "postponed",
};

export function normalizeFixture(f: ProviderFixture): Match {
  return {
    id: `ext-${f.fixture_id}`,
    homeTeam: f.home.name.trim(),
    awayTeam: f.away.name.trim(),
    kickoffAt: f.start_ts,
    status: STATUS_MAP[f.state] ?? "scheduled",
    homeScore: f.goals.home,
    awayScore: f.goals.away,
  };
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createSportsDataClient(options: ClientOptions) {
  const {
    baseUrl,
    apiKey,
    fetchFn = fetch,
    timeoutMs = 8000,
    maxRetries = 2,
    baseDelayMs = 500,
    sleep = defaultSleep,
  } = options;

  async function requestJson(path: string): Promise<unknown> {
    let lastError: UpstreamError | null = null;
    let retryAfterHint: number | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        // 500 ms, 1000 ms, 2000 ms ... unless the server told us how long to wait.
        await sleep(retryAfterHint ?? baseDelayMs * 2 ** (attempt - 1));
      }

      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}${path}`, {
          headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        const isTimeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
        lastError = new UpstreamError(isTimeout ? "Request timed out" : "Network error", null, true);
        retryAfterHint = null;
        continue;
      }

      if (response.ok) return response.json();

      // 429 and 5xx are temporary; other 4xx errors will not fix themselves.
      const retryable = response.status === 429 || response.status >= 500;
      const header = Number(response.headers.get("Retry-After"));
      retryAfterHint = Number.isFinite(header) && header > 0 ? header * 1000 : null;
      lastError = new UpstreamError(`Upstream responded ${response.status}`, response.status, retryable);
      if (!retryable) break;
    }

    throw lastError ?? new UpstreamError("Unknown upstream error", null, false);
  }

  return {
    async getFixtures(date: string): Promise<Match[]> {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD");
      const data = await requestJson(`/fixtures?date=${date}`);
      if (!data || typeof data !== "object" || !Array.isArray((data as { fixtures?: unknown }).fixtures)) {
        throw new UpstreamError("Unexpected response shape", null, false);
      }
      return (data as { fixtures: ProviderFixture[] }).fixtures.map(normalizeFixture);
    },
  };
}

export type SportsDataClient = ReturnType<typeof createSportsDataClient>;
