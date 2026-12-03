// Input validation without external libraries.
// Returns either the typed value or a list of field errors,
// so the API layer can answer with a clear 400 response.

import type { PredictionInput } from "./types";

export const MAX_GOALS = 20;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

function isGoalCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_GOALS;
}

export function validatePrediction(body: unknown): ValidationResult<PredictionInput> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: ["body must be a JSON object"] };
  }

  const { matchId, home, away } = body as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof matchId !== "string" || matchId.trim() === "" || matchId.length > 64) {
    errors.push("matchId must be a non-empty string (max 64 chars)");
  }
  if (!isGoalCount(home)) errors.push(`home must be an integer from 0 to ${MAX_GOALS}`);
  if (!isGoalCount(away)) errors.push(`away must be an integer from 0 to ${MAX_GOALS}`);

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { matchId: (matchId as string).trim(), home: home as number, away: away as number } };
}
