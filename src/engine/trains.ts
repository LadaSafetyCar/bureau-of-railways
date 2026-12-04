// The train designer: rate a design from its parts, check what is unlocked, and order a fleet.
// Designed fleets keep their ratings, which feed crowding, fleet condition, Trust and on-time running.
import { PART_BY_ID, PARTS, SLOTS, STARTER_PARTS, type PartDef, type PartSlot } from "../content/trains";
import { researched } from "./hq";
import type { DesignStats, GameState, ProjectSpec, TrainDesign } from "./types";

const clamp = (v: number) => Math.max(0, Math.min(100, v));
const round1 = (n: number) => Math.round(n * 10) / 10;

export function designParts(d: TrainDesign): PartDef[] {
  return SLOTS.map(({ id }) => PART_BY_ID[id][d.parts[id]] ?? PART_BY_ID[id][STARTER_PARTS[id]]);
}

export interface DesignSummary extends DesignStats {
  /** $M per car. */
  costPerCar: number;
  /** Months from order to delivery. */
  lead: number;
  family: string;
  govt: number;
  deck: "single" | "double";
  /** $M a month saved per 100 cars. */
  energySaving: number;
  /** Parts researched in-house are new and riskier to build. */
  newParts: number;
}

export function rateDesign(d: TrainDesign): DesignSummary {
  const parts = designParts(d);
  const sum = (k: keyof PartDef) => parts.reduce((n, p) => n + (Number(p[k]) || 0), 0);
  const body = PART_BY_ID.body[d.parts.body] ?? PART_BY_ID.body.double;
  const builder = PART_BY_ID.builder[d.parts.builder] ?? PART_BY_ID.builder.goninan;
  const newParts = parts.filter((p) => p.requires).length;
  return {
    capacity: clamp(50 + sum("capacity")),
    reliability: clamp(50 + sum("reliability")),
    comfort: clamp(50 + sum("comfort")),
    dwell: clamp(50 + sum("dwell")),
    safety: sum("safety"),
    costPerCar: round1(Math.max(1, sum("cost"))),
    lead: 24 + sum("lead") + 2 * newParts,
    family: builder.family ?? "Custom",
    govt: builder.govt ?? 0,
    deck: body.deck ?? "double",
    energySaving: sum("energySaving"),
    newParts,
  };
}

export function partLocked(s: GameState, p: PartDef): string | null {
  if (!p.requires || researched(s, p.requires)) return null;
  return `Needs research: ${p.requires}`;
}

export function designProblems(s: GameState, d: TrainDesign): string[] {
  const out: string[] = [];
  if (!d.name.trim()) out.push("Give the design a name.");
  for (const { id, label } of SLOTS) {
    const p = PART_BY_ID[id][d.parts[id]];
    if (!p) out.push(`Choose a part for ${label.toLowerCase()}.`);
    else if (partLocked(s, p)) out.push(`${p.name} has not been researched yet.`);
  }
  return out;
}

export function newDesign(s: GameState): TrainDesign {
  let n = s.designs.length + 1;
  while (s.designs.some((d) => d.id === `D${n}`)) n++;
  return { id: `D${n}`, name: `Design ${n}`, parts: { ...STARTER_PARTS } };
}

/** Best part for each slot by a simple weighting, from what is unlocked. Used by the bot and as a hint. */
export function suggestDesign(s: GameState): TrainDesign {
  const d = newDesign(s);
  for (const { id } of SLOTS) {
    const options = PARTS[id].filter((p) => !partLocked(s, p));
    const value = (p: PartDef) =>
      (p.reliability ?? 0) * 1.2 + (p.capacity ?? 0) * 0.6 + (p.comfort ?? 0) * 0.6 + (p.dwell ?? 0) * 0.5 + (p.safety ?? 0) * 2 +
      (p.govt ?? 0) - p.cost * 8;
    d.parts[id] = [...options].sort((a, b) => value(b) - value(a))[0].id;
  }
  d.name = "Balanced design";
  return d;
}

/** A design that has been ordered is frozen, so every car of a class matches its ratings. */
export function designFrozen(s: GameState, id: string): boolean {
  return s.fleet.some((f) => f.id === id) || s.projects.some((p) => p.id === `order-${id}`);
}

export function orderBlocked(s: GameState, d: TrainDesign, cars: number): string | null {
  const problems = designProblems(s, d);
  if (problems.length) return problems[0];
  if (s.projects.some((p) => p.id.startsWith("order-"))) return "A fleet order is already in production.";
  if (cars <= 0) return "Choose how many cars to order.";
  return null;
}

export function orderSpec(s: GameState, d: TrainDesign, cars: number, replace?: string): ProjectSpec {
  const r = rateDesign(d);
  const stats: DesignStats = { capacity: r.capacity, reliability: r.reliability, comfort: r.comfort, dwell: r.dwell, safety: r.safety, energy: r.energySaving };
  const retiring = replace ? Math.min(cars, s.fleet.find((f) => f.id === replace)?.cars ?? 0) : 0;
  const year = s.date.year + Math.ceil((s.date.month + r.lead) / 12) - 1;
  const share = cars / Math.max(1, s.fleet.reduce((n, f) => n + f.cars, 0));
  return {
    id: `order-${d.id}`,
    name: `${d.name}: ${cars} cars`,
    tags: ["fleet", "project"],
    months: r.lead,
    totalCost: Math.round(r.costPerCar * cars),
    delayRisk: 0.05 + 0.03 * r.newParts,
    onComplete: {
      safety: round1(r.safety * Math.min(1, share * 3)),
      trust: round1(2 + Math.max(0, r.comfort - 50) * 0.05),
      addFleet: [{
        id: d.id, name: d.name, model: `Own design, built by ${PART_BY_ID.builder[d.parts.builder]?.name ?? "local builder"}`,
        family: r.family, cars, builtYear: year, role: r.deck === "single" ? "Suburban (single-deck)" : "Suburban / intercity", design: stats,
      }],
      retireFleet: retiring ? [{ id: replace!, cars: retiring }] : undefined,
    },
  };
}

// ---------- Effects of designed fleets on the network ----------

const NEUTRAL: DesignStats = { capacity: 50, reliability: 50, comfort: 50, dwell: 50, safety: 0 };

/** Car-weighted average ratings of the whole fleet; off-the-shelf classes count as 50. */
export function fleetRatings(s: GameState): DesignStats {
  const cars = s.fleet.reduce((n, f) => n + f.cars, 0) || 1;
  const avg = (k: keyof DesignStats) => s.fleet.reduce((n, f) => n + ((f.design ?? NEUTRAL)[k] ?? 0) * f.cars, 0) / cars;
  return { capacity: avg("capacity"), reliability: avg("reliability"), comfort: avg("comfort"), dwell: avg("dwell"), safety: avg("safety") };
}

/** Cars weighted by how many people each carries (capacity 50 = 1 car). */
export function effectiveCars(s: GameState): number {
  return s.fleet.reduce((n, f) => n + f.cars * (1 + ((f.design?.capacity ?? 50) - 50) / 100), 0);
}

/** Monthly energy savings from designed fleets, $M. */
export function designEnergySaving(s: GameState): number {
  return round1(s.fleet.reduce((n, f) => n + ((f.design?.energy ?? 0) * f.cars) / 100, 0));
}

export const designBonus = {
  /** Points on the fleet condition equilibrium. */
  fleet: (s: GameState) => (fleetRatings(s).reliability - 50) * 0.25,
  /** Points on the Trust target. */
  trust: (s: GameState) => (fleetRatings(s).comfort - 50) * 0.12,
  /** Percentage points of on-time running. */
  otp: (s: GameState) => (fleetRatings(s).dwell - 50) * 0.06,
};

export type { PartSlot };
