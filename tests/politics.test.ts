import { describe, expect, it } from "vitest";
import { advance, choose, newGame, peopleAction } from "../src/engine/game";
import { ELECTIONS } from "../src/content/history";
import { budget, capitalGrant } from "../src/engine/sim";
import { fatigue, forecast, recordRailShock, winChance } from "../src/engine/politics";
import type { GameState } from "../src/engine/types";

function started(): GameState {
  let s = newGame({ ceoName: "T", background: "engineer", character: "straight", mode: "realist", seed: 9 });
  while (s.queue[0]?.kind === "event") s = choose(s, 0).state;
  return s;
}
const at = (s: GameState, year: number, month = 3): GameState => ({ ...s, date: { year, month } });
const el = (year: number) => ELECTIONS.find((e) => e.date.year === year)!;

describe("election model", () => {
  it("time in office costs nothing for four years, then 0.75 points a year", () => {
    expect(fatigue(3)).toBe(0);
    expect(fatigue(8)).toBe(3);
    expect(fatigue(16)).toBe(9);
  });

  it("reproduces the real results with a neutral railway", () => {
    const s = started();
    const neutral = { ...s, history: [] };
    expect(forecast(at(neutral, 2003), el(2003)).share).toBeCloseTo(56, 0);
    expect(forecast(at(neutral, 2007), el(2007)).share).toBeCloseTo(52, 0);
    expect(forecast(at(neutral, 2011), el(2011)).share).toBeCloseTo(36, 0);
  });

  it("recomputes fatigue for whoever is actually in power", () => {
    const s = started();
    const coalition = { ...at(s, 2011), history: [], government: { party: "Coalition" as const, railAttitude: 50, since: 2007 } };
    // Labor's 2011 collapse was mostly 16 years of fatigue; a four-year-old Coalition government faces only the mood.
    expect(forecast(coalition, el(2011)).share).toBeGreaterThan(53);
  });

  it("caps the rail effect at 3 points", () => {
    let s = at(started(), 2015);
    for (let i = 0; i < 10; i++) recordRailShock(s, -1.5, "crash");
    const rail = forecast(s, el(2015)).parts.find((p) => p.label === "Your railway")!.value;
    expect(rail).toBe(-3);
  });

  it("win chance is 50/50 at 50% and near-certain at 56%", () => {
    expect(winChance(50)).toBeCloseTo(0.5);
    expect(winChance(56)).toBeGreaterThan(0.99);
  });
});

describe("party platforms", () => {
  it("only a Coalition government lets you contract out maintenance", () => {
    const s = started();
    expect(() => peopleAction(s, "contract")).toThrow();
    const c = { ...s, government: { party: "Coalition" as const, railAttitude: 50, since: 2003 } };
    const before = budget(c).maintenance;
    const r = peopleAction(c, "contract").state;
    expect(budget(r).maintenance).toBe(before - 4);
    expect(r.union.mood).toBeLessThan(c.union.mood);
  });

  it("only a Labor government signs a joint safety charter", () => {
    const s = started();
    const r = peopleAction(s, "charter").state;
    expect(r.systems.culture).toBeGreaterThan(s.systems.culture);
    const c = { ...s, government: { party: "Coalition" as const, railAttitude: 50, since: 2003 } };
    expect(() => peopleAction(c, "charter")).toThrow();
  });

  it("a Coalition government gives a bigger capital grant", () => {
    const s = started();
    const c = { ...s, government: { ...s.government, party: "Coalition" as const } };
    expect(capitalGrant(c)).toBeGreaterThan(capitalGrant(s));
  });

  it("the election card carries the vote breakdown", () => {
    let s = started();
    while (!s.queue.some((q) => q.kind === "election")) {
      if (s.queue.length) s = { ...s, queue: s.queue.slice(1) };
      else s = advance(s, 1);
    }
    const card = s.queue.find((q) => q.kind === "election");
    expect(card?.kind === "election" && card.parts?.length).toBe(3);
  });
});
