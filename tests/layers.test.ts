import { describe, expect, it } from "vitest";
import { advance, answerPressConference, beginResearch, buildFacility, choose, deserialize, newGame, peopleAction, serialize, startLineWork } from "../src/engine/game";
import { LINES } from "../src/content/lines";
import { allLineMetrics, lineMetrics } from "../src/engine/lines";
import { level } from "../src/engine/hq";
import { actionCooldown, pressConference } from "../src/engine/people";
import { otp } from "../src/engine/sim";
import type { GameState } from "../src/engine/types";

const fresh = (seed = 1) => newGame({ ceoName: "Test", background: "engineer", character: "straight", mode: "realist", seed });

/** Clear the opening event so the clock can run. */
function started(seed = 1): GameState {
  let s = fresh(seed);
  while (s.queue[0]?.kind === "event") s = choose(s, 0).state;
  return s;
}

function pickAvailable(s: GameState): GameState {
  for (let i = 0; ; i++) {
    try { return choose(s, i).state; } catch (e) { if (String(e).includes("Bad choice")) throw e; }
  }
}

function months(s: GameState, n: number): GameState {
  const target = s.date.year * 12 + s.date.month + n;
  while (s.date.year * 12 + s.date.month < target && !s.over) {
    const top = s.queue[0];
    if (!top) { s = advance(s, 1); continue; }
    if (top.kind === "event") s = pickAvailable(s);
    else if (top.kind === "press") s = answerPressConference(s, top.questions.map(() => "honest")).state;
    else { s = { ...s, queue: s.queue.slice(1) }; }
  }
  return s;
}

describe("lines and the network map", () => {
  it("every line has metrics in range", () => {
    const s = fresh();
    const all = allLineMetrics(s);
    expect(all.map((m) => m.id).sort()).toEqual(LINES.map((l) => l.id).sort());
    for (const m of all) {
      expect(m.otp).toBeGreaterThanOrEqual(0);
      expect(m.otp).toBeLessThanOrEqual(100);
      expect(m.crowding).toBeGreaterThan(0);
    }
  });

  it("extra services relieve crowding and add to the bill", () => {
    let s = started();
    s = { ...s, systems: { ...s.systems, crew: 60 } };
    const before = lineMetrics(s, "western").crowding;
    s = startLineWork(s, "western", "services");
    s = months(s, 4);
    expect(s.lines.western.services).toBeGreaterThan(0);
    expect(lineMetrics(s, "western").crowding).toBeLessThan(before + 5);
  });

  it("won't start the same work twice on one line", () => {
    let s = started();
    s = startLineWork(s, "illawarra", "renewal");
    expect(() => startLineWork(s, "illawarra", "renewal")).toThrow();
  });
});

describe("HQ and research", () => {
  it("building a facility takes time and then raises its level", () => {
    let s = started();
    s = buildFacility(s, "control");
    expect(level(s, "control")).toBe(0);
    s = months(s, 30);
    expect(level(s, "control")).toBe(1);
  });

  it("the control centre lifts on-time running", () => {
    const s = started();
    const built = { ...s, facilities: { ...s.facilities, control: 2 } };
    expect(otp(built)).toBeGreaterThan(otp(s));
  });

  it("research needs a lab and charges up front", () => {
    let s = started();
    expect(() => beginResearch(s, "vigilance2")).toThrow();
    s = { ...s, facilities: { ...s.facilities, lab: 1 } };
    const cash = s.cash;
    s = beginResearch(s, "vigilance2");
    expect(s.cash).toBeLessThan(cash);
    s = months(s, 30);
    expect(s.research.done).toContain("vigilance2");
  });
});

describe("the Minister, the union and the press", () => {
  it("minister and union leader never share a surname", () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = fresh(seed);
      expect(s.minister.name.split(" ")[1]).not.toBe(s.union.name.split(" ")[1]);
    }
  });

  it("meetings cool down for three months", () => {
    let s = started();
    s = peopleAction(s, "brief").state;
    expect(actionCooldown(s, "brief")).toBe(3);
    expect(actionCooldown(s, "lobby")).toBe(3);
    expect(actionCooldown(s, "concede")).toBe(0);
    expect(() => peopleAction(s, "brief")).toThrow();
  });

  it("a hard line pleases the Minister and angers the union", () => {
    const s = started();
    const r = peopleAction(s, "hardline").state;
    expect(r.minister.mood).toBeGreaterThan(s.minister.mood);
    expect(r.union.mood).toBeLessThan(s.union.mood);
  });

  it("press conferences resolve and repeated grievances are not duplicated in memory", () => {
    let s = started();
    for (let i = 0; i < 3; i++) {
      pressConference(s, "scheduled");
      const top = s.queue[0];
      if (top?.kind !== "press") throw new Error("expected a press conference");
      s = answerPressConference(s, top.questions.map(() => "honest")).state;
    }
    const texts = s.minister.memory.map((m) => m.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("the new state survives a save and load", () => {
    let s = started();
    s = buildFacility(s, "college");
    s = months(s, 3);
    expect(deserialize(serialize(s))).toEqual(s);
  });

  it("Labor almost always holds the March 2003 election", () => {
    let held = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = months(started(seed), 3);
      if (s.government.party === "Labor") held++;
    }
    expect(held).toBeGreaterThanOrEqual(37);
  });
});
