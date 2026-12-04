import { describe, expect, it } from "vitest";
import { advance, choose, deserialize, deleteDesign, newGame, orderFleet, saveDesign, serialize } from "../src/engine/game";
import { PARTS, SLOTS, STARTER_PARTS } from "../src/content/trains";
import { RESEARCH } from "../src/content/hq";
import { capacityFactor } from "../src/engine/lines";
import { equilibrium } from "../src/engine/sim";
import { designProblems, newDesign, partLocked, rateDesign, suggestDesign } from "../src/engine/trains";
import type { GameState, TrainDesign } from "../src/engine/types";

function started(): GameState {
  let s = newGame({ ceoName: "T", background: "engineer", character: "straight", mode: "realist", seed: 5 });
  while (s.queue[0]?.kind === "event") s = choose(s, 0).state;
  return { ...s, cash: 2000 };
}

/** Run months, clearing anything that needs the player in the cheapest way. */
function months(s: GameState, n: number): GameState {
  const target = s.date.year * 12 + s.date.month + n;
  while (s.date.year * 12 + s.date.month < target && !s.over) {
    if (!s.queue.length) { s = advance(s, 1); continue; }
    s = { ...s, queue: s.queue.slice(1) };
  }
  return s;
}

const design = (parts: Partial<Record<string, string>> = {}, id = "D1"): TrainDesign => ({ id, name: "Harbour Runner", parts: { ...STARTER_PARTS, ...parts } as Record<string, string> });

describe("train designer content", () => {
  it("every slot has a free starter part and every research requirement exists", () => {
    const ids = new Set(RESEARCH.map((r) => r.id));
    for (const { id } of SLOTS) {
      expect(PARTS[id].some((p) => p.id === STARTER_PARTS[id] && !p.requires)).toBe(true);
      for (const p of PARTS[id]) if (p.requires) expect(ids.has(p.requires)).toBe(true);
    }
  });
});

describe("rating designs", () => {
  it("the starter design is about a Tangara", () => {
    const r = rateDesign(design());
    expect(r.capacity).toBe(60);
    expect(r.reliability).toBe(50);
    expect(r.lead).toBe(26);
  });

  it("single-deck trades capacity for faster boarding", () => {
    const dd = rateDesign(design());
    const sd = rateDesign(design({ body: "single" }));
    expect(sd.capacity).toBeLessThan(dd.capacity);
    expect(sd.dwell).toBeGreaterThan(dd.dwell);
    expect(sd.costPerCar).toBeLessThan(dd.costPerCar);
  });

  it("researched parts are locked until the research is done", () => {
    const s = started();
    const regen = PARTS.traction.find((p) => p.id === "ac_regen")!;
    expect(partLocked(s, regen)).not.toBeNull();
    expect(designProblems(s, design({ traction: "ac_regen" }))).not.toEqual([]);
    const done = { ...s, research: { done: ["regen"] } };
    expect(partLocked(done, regen)).toBeNull();
    expect(designProblems(done, design({ traction: "ac_regen" }))).toEqual([]);
  });

  it("the suggestion only uses unlocked parts", () => {
    const s = started();
    expect(designProblems(s, suggestDesign(s))).toEqual([]);
  });
});

describe("ordering a fleet", () => {
  it("saves, orders, delivers and retires the replaced class", () => {
    let s = started();
    const d = { ...newDesign(s), name: "Harbour Runner", parts: { ...STARTER_PARTS, interior: "premium", bogies: "air" } };
    s = saveDesign(s, d);
    const sCars = s.fleet.find((f) => f.id === "S")!.cars;
    s = orderFleet(s, d.id, 160, "S");
    expect(s.projects.some((p) => p.id === `order-${d.id}`)).toBe(true);
    expect(() => saveDesign(s, { ...d, name: "Changed" })).toThrow();
    expect(() => deleteDesign(s, d.id)).toThrow();
    s = months(s, 40);
    const cls = s.fleet.find((f) => f.id === d.id)!;
    expect(cls.cars).toBe(160);
    expect(cls.name).toBe("Harbour Runner");
    expect(cls.design?.comfort).toBeGreaterThan(50);
    expect(s.fleet.find((f) => f.id === "S")!.cars).toBe(sCars - 160);
  });

  it("only one fleet order at a time", () => {
    let s = started();
    s = saveDesign(s, design());
    s = saveDesign(s, design({}, "D2"));
    s = orderFleet(s, "D1", 40);
    expect(() => orderFleet(s, "D2", 40)).toThrow();
  });

  it("bigger, more reliable trains ease crowding and lift fleet condition", () => {
    const s = started();
    const better = {
      ...s,
      fleet: [...s.fleet, { id: "D1", name: "Big", family: "Alstom", cars: 400, builtYear: 2006, role: "Suburban", design: { capacity: 80, reliability: 80, comfort: 60, dwell: 60, safety: 5 } }],
    };
    const plain = { ...s, fleet: [...s.fleet, { id: "X", name: "Plain", family: "Alstom", cars: 400, builtYear: 2006, role: "Suburban" }] };
    expect(capacityFactor(better)).toBeGreaterThan(capacityFactor(plain));
    expect(equilibrium(better).fleet).toBeGreaterThan(equilibrium(plain).fleet);
  });

  it("designs survive a save and load, and old saves get an empty design office", () => {
    let s = saveDesign(started(), design());
    expect(deserialize(serialize(s)).designs).toEqual(s.designs);
    const old = JSON.parse(serialize(s));
    delete old.designs;
    expect(deserialize(JSON.stringify(old)).designs).toEqual([]);
  });
});
