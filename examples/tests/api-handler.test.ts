import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleRequest, type Store } from "../src/api-handler";

const NOW = 1_800_000_000;
let store: Store;

beforeEach(() => {
  store = {
    matches: new Map([
      ["m1", { id: "m1", homeTeam: "Red FC", awayTeam: "Blue United", kickoffAt: NOW + 3600, status: "scheduled", homeScore: null, awayScore: null }],
      ["m2", { id: "m2", homeTeam: "Green City", awayTeam: "Gold Town", kickoffAt: NOW - 60, status: "live", homeScore: 0, awayScore: 0 }],
    ]),
    predictions: new Map(),
  };
});

function post(body: unknown, user: string | null = "u1") {
  return new Request("https://example.test/demo/predictions", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(user ? { "x-demo-user": user } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("handleRequest", () => {
  it("lists matches sorted by kickoff", async () => {
    const res = await handleRequest(new Request("https://example.test/demo/matches"), store, NOW);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { matches: { id: string }[] };
    expect(data.matches.map((m) => m.id)).toEqual(["m2", "m1"]);
  });

  it("saves a prediction and overwrites it on repeat (upsert)", async () => {
    expect((await handleRequest(post({ matchId: "m1", home: 1, away: 0 }), store, NOW)).status).toBe(200);
    expect((await handleRequest(post({ matchId: "m1", home: 2, away: 2 }), store, NOW)).status).toBe(200);
    expect(store.predictions.size).toBe(1);
    expect(store.predictions.get("u1:m1")).toMatchObject({ home: 2, away: 2 });
  });

  it.each([
    ["invalid JSON", post("{not json"), 400],
    ["validation error", post({ matchId: "m1", home: 99, away: 0 }), 400],
    ["missing user", post({ matchId: "m1", home: 1, away: 0 }, null), 401],
    ["unknown match", post({ matchId: "nope", home: 1, away: 0 }), 404],
    ["match already started", post({ matchId: "m2", home: 1, away: 0 }), 409],
  ])("returns a typed error for %s", async (_name, request, status) => {
    const res = await handleRequest(request, store, NOW);
    expect(res.status).toBe(status);
    const data = (await res.json()) as { ok: boolean; error: { code: string } };
    expect(data.ok).toBe(false);
    expect(typeof data.error.code).toBe("string");
  });

  it("returns 405 for a wrong method and 404 for an unknown route", async () => {
    expect((await handleRequest(new Request("https://example.test/demo/matches", { method: "DELETE" }), store, NOW)).status).toBe(405);
    expect((await handleRequest(new Request("https://example.test/demo/unknown"), store, NOW)).status).toBe(404);
  });

  it("hides internal error details behind a 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { matches: null } as unknown as Store;
    const res = await handleRequest(new Request("https://example.test/demo/matches"), broken, NOW);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: { code: "internal_error", message: "Something went wrong" } });
  });
});
