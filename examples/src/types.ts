// Shared demo types. The data model is intentionally simplified.

export type MatchStatus = "scheduled" | "live" | "finished" | "postponed";

export interface Match {
  id: string;
  homeTeam: string;
  awayTeam: string;
  /** Kickoff time in unix seconds (UTC). */
  kickoffAt: number;
  status: MatchStatus;
  homeScore: number | null;
  awayScore: number | null;
}

export interface PredictionInput {
  matchId: string;
  home: number;
  away: number;
}
