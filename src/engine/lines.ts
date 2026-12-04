// Per-line performance: each line has its own condition offsets, services and crowding.
// The network-wide systems are the baseline; lines differ from it.
import { INITIAL_FLEET } from "../content/fleet";
import { LINE_BY_ID, LINES, TOTAL_WEIGHT } from "../content/lines";
import { clamp, round1 } from "./effects";
import { monthIndex } from "./dates";
import { otp } from "./sim";
import type { GameState, LineState, ProjectSpec } from "./types";

export function initialLines(): Record<string, LineState> {
  return Object.fromEntries(LINES.map((l) => [l.id, { track: l.track, signalling: l.signalling, services: 0 }]));
}

const INITIAL_CARS = INITIAL_FLEET.reduce((n, f) => n + f.cars, 0);

/** Passenger demand relative to 2003: population growth plus how much people trust the railway. */
export function ridership(s: GameState): number {
  const years = (monthIndex(s.date) - (2003 * 12 + 1)) / 12;
  return 1 + 0.015 * years + (s.stats.trust - 40) * 0.003;
}

/** Fleet size relative to 2003. New fleets relieve crowding everywhere. */
export function capacityFactor(s: GameState): number {
  const cars = s.fleet.reduce((n, f) => n + f.cars, 0);
  return Math.max(0.6, cars / INITIAL_CARS);
}

export interface LineMetrics {
  id: string;
  otp: number;
  crowding: number;
  track: number;
  signalling: number;
}

export function lineMetrics(s: GameState, id: string): LineMetrics {
  const def = LINE_BY_ID[id];
  const st = s.lines?.[id] ?? { track: def.track, signalling: def.signalling, services: 0 };
  const crowding = (def.load * ridership(s)) / capacityFactor(s) / (1 + 0.06 * st.services);
  const o = otp(s) + 0.3 * st.track + 0.3 * st.signalling - Math.max(0, crowding - 110) * 0.12 - st.services * 0.4;
  return {
    id,
    otp: round1(clamp(o, 30, 99)),
    crowding: Math.round(crowding),
    track: round1(clamp(s.systems.track + st.track)),
    signalling: round1(clamp(s.systems.signalling + st.signalling)),
  };
}

export function allLineMetrics(s: GameState): LineMetrics[] {
  return LINES.map((l) => lineMetrics(s, l.id));
}

/** Patronage-weighted average crowding, % of seats. */
export function averageCrowding(s: GameState): number {
  return LINES.reduce((n, l) => n + lineMetrics(s, l.id).crowding * l.weight, 0) / TOTAL_WEIGHT;
}

/** Monthly: line-specific improvements fade slowly back toward the network average. */
export function lineWear(s: GameState) {
  for (const l of LINES) {
    const st = s.lines[l.id];
    if (st.track > l.track) st.track = round1(st.track - 0.04);
    if (st.signalling > l.signalling) st.signalling = round1(st.signalling - 0.03);
  }
}

// ---------- Player-started line works ----------

export type LineWork = "renewal" | "resignal" | "services" | "stations";

export const LINE_WORKS: Record<LineWork, { name: string; blurb: string }> = {
  renewal: { name: "Track and points renewal", blurb: "Relay worn track and points. Fewer speed restrictions and failures." },
  resignal: { name: "Resignalling", blurb: "Replace relay interlockings with computer interlocking and better signals." },
  services: { name: "Extra peak services", blurb: "Add trains in the peak. Less crowding, but needs crews and costs money every month." },
  stations: { name: "Station upgrades", blurb: "Lifts, wider platforms and better information. Passengers notice." },
};

export function lineWorkSpec(lineId: string, work: LineWork): ProjectSpec {
  const def = LINE_BY_ID[lineId];
  const w = def.weight / TOTAL_WEIGHT; // 0.02 .. 0.17
  const size = 0.6 + w * 6; // bigger lines cost more
  const id = `${work}-${lineId}`;
  switch (work) {
    case "renewal":
      return {
        id, name: `${def.name}: track renewal`, tags: ["line", "project"], months: 12, totalCost: Math.round(30 * size),
        onComplete: { line: { id: lineId, track: 12 }, track: Math.round(30 * w * 10) / 10 + 0.5, safety: 1 },
      };
    case "resignal":
      return {
        id, name: `${def.name}: resignalling`, tags: ["line", "signalling", "project"], months: 20, totalCost: Math.round(55 * size),
        delayRisk: 0.07, legacy: w > 0.1 ? 1 : 0,
        onComplete: { line: { id: lineId, signalling: 15 }, signalling: Math.round(35 * w * 10) / 10 + 0.5, safety: 2 },
      };
    case "services":
      return {
        id, name: `${def.name}: extra peak services`, tags: ["line", "project"], months: 3, totalCost: Math.round(6 * size),
        onComplete: { line: { id: lineId, services: 1 }, trust: 1 },
      };
    case "stations":
      return {
        id, name: `${def.name}: station upgrades`, tags: ["line", "project"], months: 18, totalCost: Math.round(35 * size),
        onComplete: { trust: Math.round(10 * size) / 10 + 1, line: { id: lineId, stations: 1 } },
      };
  }
}


export function lineWorkBlocked(s: GameState, lineId: string, work: LineWork): string | null {
  if (s.projects.some((p) => p.id === `${work}-${lineId}`)) return "Already under way on this line.";
  // Works stop paying off once a line is in good shape, so they can't be repeated forever.
  const st = s.lines[lineId] ? lineMetrics(s, lineId) : undefined;
  if (work === "renewal" && st && st.track >= 80) return "Track on this line is already in good condition.";
  if (work === "resignal" && st && st.signalling >= 80) return "Signalling on this line is already modern.";
  if (work === "stations" && Number(s.flags[`stations_${lineId}`] ?? 0) >= 2) return "Stations on this line have already been upgraded twice.";
  if (work === "services") {
    if ((s.lines[lineId]?.services ?? 0) >= 4) return "The line can't take any more peak trains.";
    if (s.systems.crew < 45) return "Not enough crews. Recruit first.";
  }
  return null;
}

/** Each extra service costs money every month to run. */
export function servicesCost(s: GameState): number {
  return Object.values(s.lines ?? {}).reduce((n, l) => n + l.services * 0.6, 0);
}
