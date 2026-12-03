import { describe, expect, it } from "vitest";
import { validatePrediction } from "../src/validation";

describe("validatePrediction", () => {
  it("accepts a valid prediction and trims the id", () => {
    expect(validatePrediction({ matchId: " m1 ", home: 2, away: 1 })).toEqual({
      ok: true,
      value: { matchId: "m1", home: 2, away: 1 },
    });
  });

  it("collects every field error at once", () => {
    const result = validatePrediction({ matchId: "", home: -1, away: 1.5 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toHaveLength(3);
  });

  it.each([null, "text", [1, 2], 42])("rejects a non-object body: %j", (body) => {
    expect(validatePrediction(body).ok).toBe(false);
  });

  it("rejects numbers sent as strings", () => {
    expect(validatePrediction({ matchId: "m1", home: "2", away: 1 }).ok).toBe(false);
  });
});
