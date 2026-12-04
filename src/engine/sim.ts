// The monthly simulation: budget, network decay, projects, stat drift and what interrupts the player.
import { ELECTIONS, GOVERNMENT_DEFAULTS } from "../content/history";
import { EVENTS } from "../content/events";
import { addMonths, formatDate, inWindow, monthIndex, monthsBetween, sameMonth } from "./dates";
import { applyEffects, clamp, round1 } from "./effects";
import { chance, pickWeighted } from "./rng";
import type { GameEvent, GameState, HeadlineStat, Party, Snapshot } from "./types";
import { SYSTEM_STATS } from "./types";

// ---------- Derived figures ----------

/** On-time running, %. Historically CityRail sat in the 60s-70s in 2003. */
export function otp(s: GameState): number {
  const sys = s.systems;
  let v = 70 + 0.25 * (sys.signalling - 50) + 0.2 * (sys.track - 50) + 0.25 * (sys.fleet - 50) + 0.3 * (sys.crew - 50);
  if (s.flags.reliabilityTimetable) v += 6;
  if (s.flags.clearways) v += 4;
  return round1(clamp(v, 40, 98));
}

export function fleetFamilies(s: GameState): string[] {
  return [...new Set(s.fleet.map((f) => f.family))];
}

/** "Zoo fleet" penalty: every manufacturer family beyond two adds maintenance cost. */
export function zooPenalty(s: GameState): number {
  return Math.max(0, fleetFamilies(s).length - 2) * 1.5;
}

export function fleetAverageAge(s: GameState): number {
  const cars = s.fleet.reduce((n, f) => n + f.cars, 0);
  if (!cars) return 0;
  return s.fleet.reduce((sum, f) => sum + (s.date.year - f.builtYear) * f.cars, 0) / cars;
}

export function oldFleetShare(s: GameState): number {
  const cars = s.fleet.reduce((n, f) => n + f.cars, 0);
  if (!cars) return 0;
  return s.fleet.filter((f) => s.date.year - f.builtYear >= 30).reduce((n, f) => n + f.cars, 0) / cars;
}

export interface BudgetLines {
  fares: number;
  subsidy: number;
  staff: number;
  maintenance: number;
  zoo: number;
  projects: number;
  net: number;
}

/** Monthly operating budget, $M. */
export function budget(s: GameState): BudgetLines {
  const fareFactor = { freeze: 0.94, cpi: 1, above: 1.08 }[s.policies.fares];
  const fares = 30 * (otp(s) / 75) * fareFactor * (0.9 + s.stats.trust / 500);
  const subsidy = 118 + (typeof s.flags.subsidyBoost === "number" ? s.flags.subsidyBoost : 0);
  const overtime = s.systems.crew < 50 ? (50 - s.systems.crew) * 0.3 : 0;
  const staff = 95 + { freeze: -1.5, steady: 0, expand: 3 }[s.policies.recruitment] + overtime +
    (typeof s.flags.wageDeal === "number" ? s.flags.wageDeal : 0);
  const maintenance = 45 + { lean: -5, standard: 0, intensive: 6 }[s.policies.maintenance];
  const zoo = zooPenalty(s);
  const projects = s.projects.reduce((n, p) => n + p.monthlyCost, 0);
  const net = fares + subsidy - staff - maintenance - zoo - projects;
  return {
    fares: round1(fares), subsidy, staff: round1(staff), maintenance, zoo,
    projects: round1(projects), net: round1(net),
  };
}

/** January capital grant from Treasury, $M. */
export function capitalGrant(s: GameState): number {
  return Math.round(15 + 0.9 * s.stats.govt + 0.4 * s.government.railAttitude);
}

const num = (v: unknown) => (typeof v === "number" ? v : 0);

/** Where each hidden system settles if left alone: policy plus permanent assets. */
export function equilibrium(s: GameState): Record<"signalling" | "track" | "fleet" | "crew", number> {
  const m = s.policies.maintenance;
  return {
    signalling: clamp(38 + num(s.flags.eq_signalling)),
    track: clamp({ lean: 36, standard: 48, intensive: 60 }[m] + num(s.flags.eq_track)),
    fleet: clamp(56 - 30 * oldFleetShare(s) + { lean: -8, standard: 0, intensive: 7 }[m] + num(s.flags.eq_fleet)),
    crew: clamp({ freeze: 35, steady: 55, expand: 72 }[s.policies.recruitment]),
  };
}

/** Where each headline stat drifts toward if nothing else happens. */
export function driftTargets(s: GameState): Record<HeadlineStat, number> {
  const sys = s.systems;
  const o = otp(s);
  const safety = 0.35 * sys.culture + 0.25 * sys.signalling + 0.2 * sys.track + 0.2 * sys.fleet;
  // Calibrated so real-world Sydney (on-time ~93%, safety ~70) lands near 70 trust.
  const trust = 20 + (o - 75) * 1.5 + 0.35 * s.stats.safety - (s.policies.fares === "above" ? 5 : 0) +
    (s.policies.fares === "freeze" ? 3 : 0);
  const morale = 30 + { freeze: -6, steady: 0, expand: 6 }[s.policies.recruitment] +
    { lean: -4, standard: 0, intensive: 3 }[s.policies.maintenance] -
    (sys.crew < 50 ? (50 - sys.crew) * 0.5 : 0) + (sys.culture - 25) * 0.3 +
    Math.max(0, o - 85) * 0.8 + num(s.flags.moraleBase);
  const govt = 0.4 * s.stats.trust + 0.25 * s.stats.safety + 0.2 * s.government.railAttitude + 8 -
    (s.cash < 0 ? 20 : 0);
  return {
    safety: clamp(safety), trust: clamp(trust), morale: clamp(morale), govt: clamp(govt),
  };
}

export function snapshot(s: GameState): Snapshot {
  return { date: { ...s.date }, ...s.stats, cash: s.cash, otp: otp(s) };
}

// ---------- Events ----------

export function eventById(id: string): GameEvent {
  const e = EVENTS.find((x) => x.id === id);
  if (!e) throw new Error(`Unknown event ${id}`);
  return e;
}

function modeOk(s: GameState, e: GameEvent) {
  return !e.modes || e.modes.includes(s.mode);
}

export function eligiblePoolEvents(s: GameState, incident?: "minor" | "serious"): GameEvent[] {
  return EVENTS.filter((e) => {
    if (e.date || e.manual || !modeOk(s, e)) return false;
    if ((e.incident ?? undefined) !== incident) return false;
    if (e.window && !inWindow(s.date, e.window.from, e.window.to)) return false;
    const fired = s.fired[e.id] ?? [];
    if (fired.length && !e.repeatable) return false;
    if (fired.length && e.cooldown && monthsBetween(fired[fired.length - 1], s.date) < e.cooldown) return false;
    if (s.queue.some((q) => q.kind === "event" && q.eventId === e.id)) return false;
    return e.condition ? e.condition(s) : true;
  });
}

function scheduledEvents(s: GameState): GameEvent[] {
  return EVENTS.filter((e) => e.date && sameMonth(e.date, s.date) && modeOk(s, e) &&
    !(s.fired[e.id]?.length) && (e.condition ? e.condition(s) : true));
}

// ---------- Elections ----------

function runElection(s: GameState, year: number, baseIncumbentChance: number) {
  const p = clamp(baseIncumbentChance + (s.stats.trust - 50) * 0.004 + (s.stats.govt - 50) * 0.002, 0.02, 0.98);
  const incumbent = s.government.party;
  const keeps = chance(s, p);
  const winner: Party = keeps ? incumbent : incumbent === "Labor" ? "Coalition" : "Labor";
  if (keeps) {
    applyEffects(s, {
      govt: 3,
      news: { text: `${winner} returned at the ${year} state election.`, tone: "neutral" },
    });
  } else {
    s.government.party = winner;
    s.government.railAttitude = GOVERNMENT_DEFAULTS[winner].railAttitude;
    s.stats.govt = round1((s.stats.govt + 50) / 2 - 5);
    applyEffects(s, { news: { text: `Change of government: ${winner} wins the ${year} state election.`, tone: "neutral" } });
  }
  s.queue.push({ kind: "election", year, winner, changed: !keeps });
}

// ---------- The monthly tick ----------

/** Advances one month and queues anything that needs the player. */
export function tickMonth(s: GameState): void {
  s.date = addMonths(s.date, 1);
  const sys = s.systems;

  // Network wear and standing policies.
  // Each system drifts 2% a month toward an equilibrium set by policy and by the
  // permanent assets built so far. Projects lift a system above it; without renewal it sinks back.
  const eq = equilibrium(s);
  sys.signalling = clamp(sys.signalling + (eq.signalling - sys.signalling) * 0.02);
  sys.track = clamp(sys.track + (eq.track - sys.track) * 0.02);
  sys.fleet = clamp(sys.fleet + (eq.fleet - sys.fleet) * 0.02);
  sys.crew = clamp(sys.crew + (eq.crew - sys.crew) * 0.03);
  if (s.stats.morale < 30) sys.culture = clamp(sys.culture - 0.05);
  for (const k of SYSTEM_STATS) sys[k] = round1(sys[k]);

  // Money.
  s.cash = round1(s.cash + budget(s).net);

  // Projects.
  for (const p of [...s.projects]) {
    if (p.monthsLeft > 1 && chance(s, p.delayRisk)) {
      p.delays += 1;
      if (p.delays === 3) s.news.unshift({ date: { ...s.date }, text: `${p.name} is running late.`, tone: "bad" });
      continue;
    }
    p.monthsLeft -= 1;
    if (p.monthsLeft <= 0) {
      s.projects = s.projects.filter((x) => x !== p);
      applyEffects(s, p.onComplete, { tags: p.tags });
      // Half of what a project adds to the network becomes permanent (new assets, not just a refresh).
      for (const k of ["signalling", "track", "fleet"] as const) {
        const gain = p.onComplete[k];
        if (gain && gain > 0) s.flags[`eq_${k}`] = round1(num(s.flags[`eq_${k}`]) + gain * 0.5);
      }
      s.completedProjects.push({ id: p.id, name: p.name, date: { ...s.date }, legacy: p.legacy ?? 0 });
      s.news.unshift({ date: { ...s.date }, text: `${p.name} completed${p.delays ? ` (${p.delays} month${p.delays === 1 ? "" : "s"} late)` : ""}.`, tone: "good" });
    }
  }

  // Headline stats drift toward where the network says they should be.
  const targets = driftTargets(s);
  for (const k of Object.keys(targets) as HeadlineStat[]) {
    s.stats[k] = round1(clamp(s.stats[k] + (targets[k] - s.stats[k]) * 0.05));
  }
  if (s.cash < 0) {
    s.stats.govt = round1(clamp(s.stats.govt - 1.5));
    s.flags.monthsInDeficit = ((s.flags.monthsInDeficit as number) || 0) + 1;
  }

  s.history.push(snapshot(s));
  queueInterrupts(s);
}

function queueInterrupts(s: GameState) {
  if (s.date.month === 1) {
    const grant = capitalGrant(s);
    s.cash = round1(s.cash + grant);
    s.flags.lastGrant = grant;
    s.queue.push({ kind: "audit", year: s.date.year });
  }

  if (s.mode === "realist") {
    for (const el of ELECTIONS) if (sameMonth(el.date, s.date)) runElection(s, el.date.year, el.incumbentChance);
  }

  let events = 0;
  for (const e of scheduledEvents(s)) {
    s.queue.push({ kind: "event", eventId: e.id });
    events++;
  }
  const due = s.followUps.filter((f) => monthIndex(f.date) <= monthIndex(s.date));
  s.followUps = s.followUps.filter((f) => monthIndex(f.date) > monthIndex(s.date));
  for (const f of due) {
    s.queue.push({ kind: "event", eventId: f.eventId });
    events++;
  }

  if (events < 2) {
    // Random incidents: the lower Safety, the more likely; the lower on-time running, the more meltdowns.
    const serious = Math.pow((100 - s.stats.safety) / 100, 2) * 0.05;
    const minor = ((100 - otp(s)) / 100) * 0.45;
    let picked: GameEvent | undefined;
    if (chance(s, serious)) picked = pickWeighted(s, eligiblePoolEvents(s, "serious"), (e) => e.weight ?? 1);
    if (!picked && events === 0 && chance(s, minor)) picked = pickWeighted(s, eligiblePoolEvents(s, "minor"), (e) => e.weight ?? 1);
    if (!picked && events === 0 && chance(s, 0.4)) picked = pickWeighted(s, eligiblePoolEvents(s), (e) => e.weight ?? 1);
    if (picked) s.queue.push({ kind: "event", eventId: picked.id });
  }

  if (monthIndex(s.date) >= monthIndex(s.endDate)) {
    s.queue.push({ kind: "ending" });
  }
}

export function describeDate(s: GameState) {
  return formatDate(s.date, true);
}
