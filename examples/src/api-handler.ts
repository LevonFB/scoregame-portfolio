// A small REST API handler built on the standard Fetch API (Request/Response).
// The same signature works in Cloudflare Workers, Deno and Node.js 18+.
// Storage is an in-memory object so the example runs anywhere.

import type { Match, PredictionInput } from "./types";
import { validatePrediction } from "./validation";

export interface Store {
  matches: Map<string, Match>;
  /** key: `${userId}:${matchId}` */
  predictions: Map<string, PredictionInput & { userId: string }>;
}

type ErrorCode = "bad_request" | "unauthorized" | "not_found" | "method_not_allowed" | "conflict" | "internal_error";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// Every error has the same shape, so the frontend handles them in one place.
function error(status: number, code: ErrorCode, message: string, details?: string[]): Response {
  return json({ ok: false, error: { code, message, ...(details ? { details } : {}) } }, status);
}

export async function handleRequest(request: Request, store: Store, nowSeconds = Math.floor(Date.now() / 1000)): Promise<Response> {
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    // GET /demo/matches
    if (path === "/demo/matches") {
      if (request.method !== "GET") return error(405, "method_not_allowed", "Use GET");
      const matches = [...store.matches.values()].sort((a, b) => a.kickoffAt - b.kickoffAt);
      return json({ ok: true, matches });
    }

    // POST /demo/predictions
    if (path === "/demo/predictions") {
      if (request.method !== "POST") return error(405, "method_not_allowed", "Use POST");

      // Demo-only identity. A real app must verify identity on the server.
      const userId = request.headers.get("x-demo-user");
      if (!userId) return error(401, "unauthorized", "Missing demo user");

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return error(400, "bad_request", "Body is not valid JSON");
      }

      const result = validatePrediction(body);
      if (!result.ok) return error(400, "bad_request", "Validation failed", result.errors);

      const match = store.matches.get(result.value.matchId);
      if (!match) return error(404, "not_found", "Match not found");
      if (match.status !== "scheduled" || nowSeconds >= match.kickoffAt) {
        return error(409, "conflict", "Predictions for this match are closed");
      }

      // Upsert: sending the same prediction twice is safe (idempotent).
      const key = `${userId}:${match.id}`;
      store.predictions.set(key, { ...result.value, userId });
      return json({ ok: true, prediction: result.value }, 200);
    }

    return error(404, "not_found", "Route not found");
  } catch (err) {
    // Unexpected errors are logged but never leaked to the client.
    console.error("unhandled_error", err instanceof Error ? err.message : String(err));
    return error(500, "internal_error", "Something went wrong");
  }
}
