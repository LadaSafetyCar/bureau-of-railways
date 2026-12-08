// The monthly operating plan: timetable, maintenance, workforce and budget dials.
// Every figure here is a smooth function of the settings, so the player can see a forecast
// before committing, the way a Motorsport Manager setup screen previews the car.
import { clamp, round1 } from "./effects";
import { level } from "./hq";
import { monthIndex } from "./dates";
import { staffFactor } from "./staff";
import type { GameDate, GameState, OpsPlan, Policies, Workforce } from "./types";

export const DEFAULT_PLAN: OpsPlan = {
  serviceLevel: 100,
  recovery: 2,
  infraBudget: 30,
  fleetBudget: 15,
  possessions: 2,
  intake: 18,
  overtimeCap: 12,
  training: 4,
  safetyBudget: 2,
  customerBudget: 3,
  fareChange: 0,
};

export interface DialSpec {
  key: keyof OpsPlan;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}

export const DIALS: Record<keyof OpsPlan, DialSpec> = {
  serviceLevel: { key: "serviceLevel", label: "Peak services", min: 85, max: 115, step: 1, unit: "%", hint: "Trains run, against the 2003 timetable. More trains: more fares, less crowding, but more crews needed and delays spread further." },
  recovery: { key: "recovery", label: "Recovery time", min: 0, max: 8, step: 0.5, unit: "%", hint: "Slack built into running times. One late train no longer ruins a line, but every trip is a little slower." },
  infraBudget: { key: "infraBudget", label: "Track & signals budget", min: 15, max: 55, step: 1, unit: "$M/mo", hint: "Renewals, inspections and fault teams. Returns diminish above about $40M." },
  fleetBudget: { key: "fleetBudget", label: "Fleet maintenance budget", min: 6, max: 30, step: 1, unit: "$M/mo", hint: "Depot shifts, overhauls and spares. Old fleets need more." },
  possessions: { key: "possessions", label: "Weekend trackwork closures", min: 0, max: 6, step: 1, unit: "/mo", hint: "Track access for the maintenance crews. Without closures, much of the track budget is wasted on night shifts; with too many, commuters ride buses all weekend." },
  intake: { key: "intake", label: "Crew trainee intake", min: 0, max: 60, step: 1, unit: "/mo", hint: "New drivers and guards. They take about a year to qualify, so recruit before you need them." },
  overtimeCap: { key: "overtimeCap", label: "Overtime cap", min: 0, max: 20, step: 1, unit: "h/wk", hint: "Covers gaps in the roster. Expensive, and tired crews make mistakes." },
  training: { key: "training", label: "Training days", min: 2, max: 12, step: 1, unit: "days/yr", hint: "Refresher and safety training. Builds safety culture, but crews in a classroom aren't driving trains." },
  safetyBudget: { key: "safetyBudget", label: "Safety programme", min: 0, max: 12, step: 0.5, unit: "$M/mo", hint: "Audits, near-miss reporting, risk teams. Slowly builds safety culture." },
  customerBudget: { key: "customerBudget", label: "Customer service", min: 0, max: 12, step: 0.5, unit: "$M/mo", hint: "Cleaning, station staff and passenger information. Lifts public trust." },
  fareChange: { key: "fareChange", label: "Fares vs inflation", min: -5, max: 10, step: 0.5, unit: "%", hint: "Above inflation raises revenue but costs trust and some riders. A freeze is popular." },
};

/** Clamp and round every dial to its allowed range. Unknown keys are ignored. */
export function normalisePlan(p: Partial<OpsPlan>, base: OpsPlan = DEFAULT_PLAN): OpsPlan {
  const out = { ...base };
  for (const k of Object.keys(DIALS) as (keyof OpsPlan)[]) {
    const v = p[k];
    if (typeof v !== "number" || Number.isNaN(v)) continue;
    const d = DIALS[k];
    out[k] = Math.round(clamp(v, d.min, d.max) / d.step) * d.step;
  }
  return out;
}

/** Maps the old three-way policies onto dials for saves made before v0.6. */
export function planFromPolicies(p: Policies | undefined, flags: GameState["flags"]): OpsPlan {
  const plan = { ...DEFAULT_PLAN };
  if (p) {
    plan.infraBudget += { lean: -4, standard: 0, intensive: 8 }[p.maintenance];
    plan.fleetBudget += { lean: -4, standard: 0, intensive: 5 }[p.maintenance];
    plan.intake = { freeze: 0, steady: 15, expand: 35 }[p.recruitment];
    plan.fareChange = { freeze: -4, cpi: 0, above: 6 }[p.fares];
  }
  if (flags.reliabilityTimetable) { plan.recovery = 6; plan.serviceLevel = 96; }
  return plan;
}

// ---------- Maintenance ----------

/** How much of the track budget turns into real work, given track access. */
export function possessionEfficiency(p: OpsPlan): number {
  const n = p.possessions;
  return n <= 2 ? 1 - 0.18 * (2 - n) : Math.min(1.2, 1 + 0.07 * (n - 2));
}

const infraCurve = (e: number) => 60 * (1 - Math.exp(-e / 25));
const fleetCurve = (g: number) => 40 * (1 - Math.exp(-g / 12));

/** Points added to (or taken from) the track equilibrium by the maintenance plan. */
export function trackFromPlan(p: OpsPlan): number {
  const e = p.infraBudget * possessionEfficiency(p);
  return round1((infraCurve(e) - infraCurve(30)) * 1.4);
}

export function signallingFromPlan(p: OpsPlan): number {
  const e = p.infraBudget * possessionEfficiency(p);
  return round1((infraCurve(e) - infraCurve(30)) * 0.5);
}

/** Older fleets need more money for the same result. */
export function fleetFromPlan(p: OpsPlan, oldShare = 0.3): number {
  const need = 1 + Math.max(0, oldShare - 0.3);
  return round1((fleetCurve(p.fleetBudget / need) - fleetCurve(15)) * 1.4);
}

// ---------- Timetable ----------

/** On-time running points from the timetable settings. */
export function otpFromTimetable(p: OpsPlan, signalling = 50): number {
  const slack = 12 * (1 - Math.exp(-p.recovery / 3.5)) - 12 * (1 - Math.exp(-2 / 3.5));
  // Extra trains hurt more on a weak signalling system.
  const congestion = (p.serviceLevel - 100) * (0.28 + Math.max(0, 55 - signalling) / 150);
  return round1(slack - congestion);
}

/** Fare revenue factor from services and fare level. */
export function fareFactor(p: OpsPlan): number {
  const price = 1 + p.fareChange / 100;
  const riders = 1 - 0.3 * (p.fareChange / 100) + 0.01 * (p.serviceLevel - 100);
  return price * riders;
}

/** Public trust target adjustment from timetable, closures, fares and customer service. */
export function trustFromPlan(p: OpsPlan): number {
  return round1(
    0.15 * (p.serviceLevel - 100) -
    0.6 * Math.max(0, p.recovery - 3) -
    1.5 * (p.possessions - 2) -
    0.6 * p.fareChange +
    2.2 * (Math.sqrt(p.customerBudget) - Math.sqrt(3)),
  );
}

// ---------- Workforce ----------

export const CREWS_NEEDED_2003 = 4000;

export function crewsRequired(s: GameState): number {
  const extra = Object.values(s.lines ?? {}).reduce((n, l) => n + l.services, 0) * 40;
  return Math.round(CREWS_NEEDED_2003 * (s.plan.serviceLevel / 100) + extra);
}

/** Crews actually on the roster in a month, after training days, overtime and any strike. */
export function crewsAvailable(s: GameState, plan: OpsPlan = s.plan): number {
  const flex = 1 + 0.03 * num(s.flags.rosterFlex);
  const cap = s.flags.fatigueLimit ? Math.min(plan.overtimeCap, 10) : plan.overtimeCap;
  const onRoster = s.workforce.crews * (1 - plan.training / 230) * flex;
  const strike = s.negotiation?.status === "action" ? 0.82 : 1;
  return Math.round(onRoster * (1 + (cap / 40) * 0.5) * strike);
}

export function coverage(s: GameState, plan: OpsPlan = s.plan): number {
  const tmp = { ...s, plan };
  return crewsAvailable(s, plan) / crewsRequired(tmp);
}

/** Fatigue settles toward this: overtime worked, scaled by how short the roster is. */
export function fatigueTarget(s: GameState, plan: OpsPlan = s.plan): number {
  const cap = s.flags.fatigueLimit ? Math.min(plan.overtimeCap, 10) : plan.overtimeCap;
  const flex = 1 + 0.03 * num(s.flags.rosterFlex);
  const base = s.workforce.crews * (1 - plan.training / 230) * flex;
  const shortfall = clamp(crewsRequired({ ...s, plan }) / Math.max(1, base), 0.6, 1.6);
  return round1(clamp(cap * 4.2 * shortfall));
}

/** Where the crew system settles: roster coverage plus the training college. */
export function crewEquilibrium(s: GameState, plan: OpsPlan = s.plan): number {
  return clamp(55 + (coverage(s, plan) - 1.045) * 220 + 4 * level(s, "college"));
}

export function overtimeCost(s: GameState, plan: OpsPlan = s.plan): number {
  const cap = s.flags.fatigueLimit ? Math.min(plan.overtimeCap, 10) : plan.overtimeCap;
  const used = clamp(crewsRequired({ ...s, plan }) / Math.max(1, s.workforce.crews), 0.7, 1.4);
  return round1(cap * 0.25 * used);
}

/** Monthly wage bill for crews and trainees above the 2003 baseline, $M. */
export function crewWageDelta(s: GameState, plan: OpsPlan = s.plan): number {
  const trainees = s.workforce.pipeline.reduce((n, t) => n + t.n, 0) + plan.intake;
  return round1((s.workforce.crews - 3700) * 0.009 + trainees * 0.006 + (overtimeCost(s, plan) - 3));
}

export function trainingMonths(s: GameState): number {
  return 12 - 2 * level(s, "college");
}

/** 2003: 3,700 qualified crews and a thin trainee pipeline, against 4,000 needed. */
export function initialWorkforce(start: GameDate = { year: 2003, month: 2 }): Workforce {
  const now = monthIndex(start);
  return { crews: 3700, pipeline: Array.from({ length: 12 }, (_, i) => ({ ready: now + i + 1, n: 12 })), fatigue: 50 };
}

/** Monthly: trainees qualify, crews leave, fatigue settles. */
export function workforceTick(s: GameState) {
  const w = s.workforce;
  const now = monthIndex(s.date);
  const ready = w.pipeline.filter((t) => t.ready <= now).reduce((n, t) => n + t.n, 0);
  w.pipeline = w.pipeline.filter((t) => t.ready > now);
  if (s.plan.intake > 0) w.pipeline.push({ ready: now + trainingMonths(s), n: s.plan.intake });
  const attrition = 0.0036 + Math.max(0, 45 - s.stats.morale) / 12000 + Math.max(0, w.fatigue - 60) / 7000 -
    0.0008 * staffFactor(s, "ir");
  w.crews = Math.round(w.crews + ready - w.crews * Math.max(0.002, attrition));
  w.fatigue = round1(w.fatigue + (fatigueTarget(s) - w.fatigue) * 0.15);
  // Training days and the safety programme slowly build safety culture.
  s.systems.culture = clamp(s.systems.culture + 0.012 * (s.plan.training - 4) + 0.022 * (s.plan.safetyBudget - 2));
}

/** Monthly operating cost of the plan's budget dials, $M (maintenance plus programmes). */
export function planSpend(p: OpsPlan): { maintenance: number; programmes: number } {
  return { maintenance: p.infraBudget + p.fleetBudget, programmes: p.safetyBudget + p.customerBudget };
}

const num = (v: unknown) => (typeof v === "number" ? v : 0);
