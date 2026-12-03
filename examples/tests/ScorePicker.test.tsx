// Server-side render check: no browser or DOM library is needed.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScorePicker } from "../src/web/ScorePicker";

const noop = async () => {};

describe("ScorePicker", () => {
  it("renders both teams and the initial score", () => {
    const html = renderToStaticMarkup(
      <ScorePicker homeTeam="Red FC" awayTeam="Blue United" initial={{ home: 2, away: 1 }} onSave={noop} />,
    );
    expect(html).toContain("Red FC");
    expect(html).toContain("Blue United");
    expect(html).toContain(">2</output>");
    expect(html).toContain("Save prediction");
  });

  it("disables every control when predictions are closed", () => {
    const html = renderToStaticMarkup(<ScorePicker homeTeam="A" awayTeam="B" locked onSave={noop} />);
    const buttons = html.match(/<button[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(5);
    expect(buttons.every((b) => b.includes("disabled"))).toBe(true);
    expect(html).toContain("Predictions closed");
  });

  it("disables the minus button at zero", () => {
    const html = renderToStaticMarkup(<ScorePicker homeTeam="A" awayTeam="B" onSave={noop} />);
    expect(html).toMatch(/aria-label="Decrease A" disabled=""/);
  });
});
