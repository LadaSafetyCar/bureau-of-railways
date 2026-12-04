import { describe, expect, it } from "vitest";
import { acknowledge, advance, choose, deserialize, newGame, serialize } from "../src/engine/game";
import { applyEffects, headlineGainFactor } from "../src/engine/effects";
import { EVENTS } from "../src/content/events";
import { BACKGROUNDS, CHARACTERS } from "../src/content/traits";
import { score, tierFor } from "../src/engine/score";
import { play } from "../scripts/simulate";

const fresh = (seed = 1) => newGame({ ceoName: "Test", background: "engineer", character: "straight", mode: "realist", seed });

describe("new game", () => {
  it("starts the morning after Waterfall with the design's stats plus trait adjustments", () => {
    const s = newGame({ ceoName: "T", background: "staffer", character: "steady", mode: "realist", seed: 1 });
    expect(s.date).toEqual({ year: 2003, month: 2 });
    expect(s.stats).toEqual({ safety: 28, trust: 33, morale: 28, govt: 55 });
    expect(s.queue[0]).toEqual({ kind: "event", eventId: "day_one" });
  });

  it("accepts every background and character combination", () => {
    for (const b of BACKGROUNDS) for (const c of CHARACTERS) {
      expect(() => newGame({ ceoName: "T", background: b.id, character: c.id, mode: "realist", seed: 3 })).not.toThrow();
    }
  });
});

describe("determinism", () => {
  it("same seed and same choices give identical games", () => {
    const a = play(42, () => 0);
    const b = play(42, () => 0);
    expect(serialize(a)).toEqual(serialize(b));
  });

  it("different seeds diverge", () => {
    expect(serialize(play(1, () => 0))).not.toEqual(serialize(play(2, () => 0)));
  });

  it("functions never mutate their input", () => {
    const s = fresh();
    const before = serialize(s);
    choose(s, 0);
    expect(serialize(s)).toEqual(before);
  });
});

describe("effects", () => {
  it("gains get harder as a stat climbs", () => {
    expect(headlineGainFactor(28)).toBeGreaterThan(headlineGainFactor(60));
    expect(headlineGainFactor(60)).toBeGreaterThan(headlineGainFactor(90));
    const s = fresh();
    s.stats.trust = 90;
    applyEffects(s, { trust: 10 });
    expect(s.stats.trust).toBeLessThan(93);
  });

  it("clamps stats to 0-100", () => {
    const s = fresh();
    applyEffects(s, { safety: -500, morale: 500 });
    expect(s.stats.safety).toBe(0);
    expect(s.stats.morale).toBeLessThanOrEqual(100);
  });
});

describe("game flow", () => {
  it("fast-forwards until something needs the player", () => {
    let s = choose(fresh(), 0).state;
    expect(s.queue.length).toBe(0);
    s = advance(s);
    expect(s.queue.length).toBeGreaterThan(0);
  });

  it("plays to the end of the slice with an ending and a score", () => {
    for (let seed = 1; seed <= 15; seed++) {
      const s = play(seed, (_s, n) => seed % n);
      expect(s.over).toBe(true);
      if (s.sackedReason) expect(s.queue[0].kind).toBe("sacked");
      else expect(s.date).toEqual({ year: 2007, month: 3 });
      expect(score(s).total).toBeGreaterThanOrEqual(0);
    }
  });

  it("runs a January audit every year", () => {
    const s = play(5, () => 0);
    expect(s.sackedReason).toBeUndefined();
    const audits = s.history.filter((h) => h.date.month === 1).length;
    expect(audits).toBe(4);
  });

  it("save files round-trip", () => {
    const s = play(9, () => 1);
    expect(serialize(deserialize(serialize(s)))).toEqual(serialize(s));
    expect(() => deserialize("{}")).toThrow();
  });

  it("acknowledge refuses to skip an event", () => {
    expect(() => acknowledge(fresh())).toThrow();
  });
});

describe("content", () => {
  const ids = new Set(EVENTS.map((e) => e.id));
  it("has unique event ids", () => expect(ids.size).toBe(EVENTS.length));
  it("every follow-up points at a real event", () => {
    for (const e of EVENTS) for (const c of e.choices) {
      if (c.followUp) expect(ids.has(c.followUp.eventId), `${e.id} -> ${c.followUp.eventId}`).toBe(true);
    }
  });
  it("every event has at least one choice", () => {
    for (const e of EVENTS) expect(e.choices.length, e.id).toBeGreaterThan(0);
  });
});

describe("scoring", () => {
  it("maps totals to the design's tiers", () => {
    expect(tierFor(95).name).toBe("World Class");
    expect(tierFor(80).name).toBe("Best in Australia");
    expect(tierFor(65).name).toBe("Solid, Unremarkable");
    expect(tierFor(45).name).toBe("Managed Decline");
    expect(tierFor(10).name).toBe("Cautionary Tale");
  });
  it("the starting position is a Cautionary Tale", () => {
    expect(score(fresh()).tier.name).toBe("Cautionary Tale");
  });
});

describe("renaming trains", () => {
  it("renames a class, keeps the real model, and restores on empty", async () => {
    const { renameFleetClass } = await import("../src/engine/game");
    let s = fresh();
    s = renameFleetClass(s, "T", "Harbour Runner");
    const t = s.fleet.find((f) => f.id === "T")!;
    expect(t.name).toBe("Harbour Runner");
    expect(t.model).toBe("Tangara (T and G sets)");
    s = renameFleetClass(s, "T", "  ");
    expect(s.fleet.find((f) => f.id === "T")!.name).toBe("Tangara (T and G sets)");
  });
});

describe("staff and the Board", () => {
  it("starts with five executives and no Head of Safety", async () => {
    const s = fresh();
    expect(s.staff.safety).toBeNull();
    expect(Object.values(s.staff).filter(Boolean).length).toBe(5);
    expect(s.board.objectives.length).toBe(3);
    expect(s.inbox[0].subject).toMatch(/Welcome/);
  });

  it("hiring a strong Head of Safety raises the safety drift target", async () => {
    const { findCandidates, hireCandidate } = await import("../src/engine/game");
    const { driftTargets } = await import("../src/engine/sim");
    let s = fresh();
    const before = driftTargets(s).safety;
    s = findCandidates(s, "safety");
    expect(s.candidates.safety?.length).toBe(3);
    s = hireCandidate(s, "safety", s.candidates.safety![0].id);
    expect(s.staff.safety).not.toBeNull();
    expect(driftTargets(s).safety).toBeGreaterThan(before);
  });

  it("sacking pays severance", async () => {
    const { sackStaff } = await import("../src/engine/game");
    const s = fresh();
    const after = sackStaff(s, "cfo");
    expect(after.staff.cfo).toBeNull();
    expect(after.cash).toBeLessThan(s.cash);
  });

  it("advice is deterministic and points at an available option", async () => {
    const { advise } = await import("../src/engine/staff");
    const { eventById } = await import("../src/engine/sim");
    const s = fresh();
    const ev = eventById("day_one");
    const a1 = advise(s, ev, ev.choices.map(() => true));
    const a2 = advise(s, ev, ev.choices.map(() => true));
    expect(a1).toEqual(a2);
    expect(a1!.choiceIndex).toBeGreaterThanOrEqual(0);
  });

  it("old saves without staff are migrated", () => {
    const s = fresh() as unknown as Record<string, unknown>;
    delete s.staff; delete s.board; delete s.inbox;
    const loaded = deserialize(JSON.stringify(s));
    expect(loaded.staff.coo).toBeTruthy();
    expect(loaded.board.objectives.length).toBe(3);
  });
});
