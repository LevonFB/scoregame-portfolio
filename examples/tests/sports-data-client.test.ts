import { describe, expect, it, vi } from "vitest";
import { createSportsDataClient, UpstreamError } from "../src/sports-data-client";

const fixture = {
  fixture_id: 7,
  home: { name: " Red FC " },
  away: { name: "Blue United" },
  start_ts: 1_800_000_000,
  state: "FT",
  goals: { home: 2, away: 1 },
};

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const status = (code: number, headers: Record<string, string> = {}) => new Response("{}", { status: code, headers });

function makeClient(fetchFn: typeof fetch, sleep = vi.fn(async () => {})) {
  return { client: createSportsDataClient({ baseUrl: "https://sports.example", fetchFn, sleep, maxRetries: 2 }), sleep };
}

describe("sports data client", () => {
  it("normalizes the provider format", async () => {
    const { client } = makeClient(vi.fn(async () => ok({ fixtures: [fixture] })));
    expect(await client.getFixtures("2026-01-10")).toEqual([
      { id: "ext-7", homeTeam: "Red FC", awayTeam: "Blue United", kickoffAt: 1_800_000_000, status: "finished", homeScore: 2, awayScore: 1 },
    ]);
  });

  it("retries 5xx with exponential backoff, then succeeds", async () => {
    const fetchFn = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(status(503))
      .mockResolvedValueOnce(status(500))
      .mockResolvedValueOnce(ok({ fixtures: [] }));
    const { client, sleep } = makeClient(fetchFn);
    await expect(client.getFixtures("2026-01-10")).resolves.toEqual([]);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[500], [1000]]);
  });

  it("respects Retry-After on 429", async () => {
    const fetchFn = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(status(429, { "Retry-After": "3" }))
      .mockResolvedValueOnce(ok({ fixtures: [] }));
    const { client, sleep } = makeClient(fetchFn);
    await client.getFixtures("2026-01-10");
    expect(sleep).toHaveBeenCalledWith(3000);
  });

  it("does not retry a 401 and throws a typed error", async () => {
    const fetchFn = vi.fn(async () => status(401));
    const { client } = makeClient(fetchFn);
    const error = await client.getFixtures("2026-01-10").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UpstreamError);
    expect(error).toMatchObject({ status: 401, retryable: false });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("treats a timeout as retryable and gives up after maxRetries", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    const fetchFn = vi.fn(async () => { throw timeout; });
    const { client } = makeClient(fetchFn);
    await expect(client.getFixtures("2026-01-10")).rejects.toMatchObject({ message: "Request timed out", retryable: true });
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it("rejects an unexpected response shape and a bad date", async () => {
    const { client } = makeClient(vi.fn(async () => ok({ data: "?" })));
    await expect(client.getFixtures("2026-01-10")).rejects.toThrow("Unexpected response shape");
    await expect(client.getFixtures("10.01.2026")).rejects.toThrow("YYYY-MM-DD");
  });
});
