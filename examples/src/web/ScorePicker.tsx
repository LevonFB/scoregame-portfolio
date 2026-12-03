// A responsive score input card. Styles live in a CSS Module,
// so class names are scoped to this component.

import { useState } from "react";
import styles from "./ScorePicker.module.css";

const MAX_GOALS = 20;

interface StepperProps {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

function Stepper({ label, value, disabled, onChange }: StepperProps) {
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button type="button" aria-label={`Decrease ${label}`} disabled={disabled || value <= 0} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`Increase ${label}`} disabled={disabled || value >= MAX_GOALS} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

export interface ScorePickerProps {
  homeTeam: string;
  awayTeam: string;
  initial?: { home: number; away: number };
  locked?: boolean;
  onSave: (score: { home: number; away: number }) => Promise<void>;
}

export function ScorePicker({ homeTeam, awayTeam, initial = { home: 0, away: 0 }, locked = false, onSave }: ScorePickerProps) {
  const [score, setScore] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save() {
    setState("saving");
    try {
      await onSave(score);
      setState("saved");
    } catch {
      setState("error");
    }
  }

  const update = (side: "home" | "away") => (value: number) => {
    setScore((prev) => ({ ...prev, [side]: value }));
    setState("idle");
  };

  return (
    <section className={styles.card}>
      <div className={styles.row}>
        <span className={styles.team}>{homeTeam}</span>
        <Stepper label={homeTeam} value={score.home} disabled={locked} onChange={update("home")} />
      </div>
      <div className={styles.row}>
        <span className={styles.team}>{awayTeam}</span>
        <Stepper label={awayTeam} value={score.away} disabled={locked} onChange={update("away")} />
      </div>
      <button type="button" className={styles.save} disabled={locked || state === "saving"} onClick={save}>
        {locked ? "Predictions closed" : state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Save prediction"}
      </button>
      {state === "error" && <p role="alert" className={styles.error}>Could not save. Please try again.</p>}
    </section>
  );
}
