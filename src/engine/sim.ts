// The monthly simulation: budget, network decay, projects, stat drift and what interrupts the player.
import { designBonus, designEnergySaving } from "./trains";
import { ELECTIONS, GOVERNMENT_DEFAULTS } from "../content/history";
import { EVENTS } from "../content/events";
import { addMonths, formatDate, inWindow, monthIndex, monthsBetween, sameMonth } from "./dates";
import { applyEffects, clamp, round1 } from "./effects";
import { boardDrift, reviewObjectives } from "./board";
import { chance, pickWeighted } from "./rng";
import { facilityUpkeep, level, researched, researchMoney, researchTick } from "./hq";
import { averageCrowding, lineWear, ridership, servicesCost } from "./lines";
import { newMinister, peopleTick, pressConference } from "./people";
import { annualSalaries, checkContracts, developStaff, mail, senderFor, staffFactor } from "./staff";
import type { GameEvent, GameState, HeadlineStat, Party, Snapshot } from "./types";
import { SYSTEM_STATS } from "./types";

// ---------- Derived figures ----------

/** On-time running, %. Historically CityRail sat in the 60s-70s in 2003. */
export function otp(s: GameState): number {
  const sys = s.systems;
  let v = 70 + 0.25 * (sys.signalling - 50) + 0.2 * (sys.track - 50) + 0.25 * (sys.fleet - 50) + 0.3 * (sys.crew - 50);
  if (s.flags.reliabilityTimetable) v += 6;
  if (s.flags.clearways) v += 4;
  v += 3 * staffFactor(s, "coo");
  v += 1.5 * level(s, "control") + (researched(s, "dwell") ? 2 : 0);
  if (s.designs) v += designBonus.otp(s);
  return round1(clamp(v, 40, 98));
}

export function fleetFamilies(s: GameState): string[] {
  return [...new Set(s.fleet.map((f) => f.family))];
}

/** "Zoo fleet" penalty: every manufacturer family beyond two adds maintenance cost. */
export function zooPenalty(s: GameState): number {
  return round1(Math.max(0, fleetFamilies(s).length - 2) * 1.5 * (1 - 0.25 * level(s, "depots")));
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
  /** CFO's savings (negative if the CFO is weak or the post is vacant). */
  efficiency: number;
  /** Extra peak services running, $M a month. */
  services: number;
  /** HQ facility running costs. */
  facilities: number;
  /** Research savings, licence income and energy saved by your own train designs. */
  research: number;
  net: number;
}

/** Monthly operating budget, $M. */
export function budget(s: GameState): BudgetLines {
  const fareFactor = { freeze: 0.94, cpi: 1, above: 1.08 }[s.policies.fares];
  const fares = 30 * (otp(s) / 75) * fareFactor * (0.9 + s.stats.trust / 500) * (s.lines ? ridership(s) : 1);
  const subsidy = 118 + (typeof s.flags.subsidyBoost === "number" ? s.flags.subsidyBoost : 0);
  const overtime = s.systems.crew < 50 ? (50 - s.systems.crew) * 0.3 : 0;
  const staff = 95 + { freeze: -1.5, steady: 0, expand: 3 }[s.policies.recruitment] + overtime +
    (typeof s.flags.wageDeal === "number" ? s.flags.wageDeal : 0) + annualSalaries(s) / 12000;
  const maintenance = 45 + { lean: -5, standard: 0, intensive: 6 }[s.policies.maintenance];
  const zoo = zooPenalty(s);
  const projects = s.projects.reduce((n, p) => n + p.monthlyCost, 0);
  const efficiency = 1.2 * staffFactor(s, "cfo");
  const services = servicesCost(s);
  const facilities = s.facilities ? facilityUpkeep(s) : 0;
  const research = (s.research ? researchMoney(s) : 0) + designEnergySaving(s);
  const net = fares + subsidy - staff - maintenance - zoo - projects + efficiency - services - facilities + research;
  return {
    fares: round1(fares), subsidy, staff: round1(staff), maintenance, zoo,
    projects: round1(projects), efficiency: round1(efficiency), services: round1(services),
    facilities, research, net: round1(net),
  };
}

/** January capital grant from Treasury, $M. */
export function capitalGrant(s: GameState): number {
  return Math.round(15 + 0.9 * s.stats.govt + 0.4 * s.government.railAttitude + (s.minister ? (s.minister.mood - 50) * 0.5 : 0));
}

const num = (v: unknown) => (typeof v === "number" ? v : 0);

/** Where each hidden system settles if left alone: policy plus permanent assets. */
export function equilibrium(s: GameState): Record<"signalling" | "track" | "fleet" | "crew", number> {
  const m = s.policies.maintenance;
  const eng = 4 * staffFactor(s, "engineer");
  return {
    signalling: clamp(38 + num(s.flags.eq_signalling) + eng + (researched(s, "etcs_integration") ? 6 : 0)),
    track: clamp({ lean: 36, standard: 48, intensive: 60 }[m] + num(s.flags.eq_track) + eng),
    fleet: clamp(56 - 30 * oldFleetShare(s) + { lean: -8, standard: 0, intensive: 7 }[m] + num(s.flags.eq_fleet) +
      4 * level(s, "depots") + (researched(s, "predictive") ? 5 : 0) + designBonus.fleet(s)),
    crew: clamp({ freeze: 35, steady: 55, expand: 72 }[s.policies.recruitment] + 4 * level(s, "college")),
  };
}

/** Where each headline stat drifts toward if nothing else happens. */
export function driftTargets(s: GameState): Record<HeadlineStat, number> {
  const sys = s.systems;
  const o = otp(s);
  const safety = 0.35 * sys.culture + 0.25 * sys.signalling + 0.2 * sys.track + 0.2 * sys.fleet +
    5 * staffFactor(s, "safety");
  // Calibrated so real-world Sydney (on-time ~93%, safety ~70) lands near 70 trust.
  const trust = 20 + (o - 75) * 1.5 + 0.35 * s.stats.safety - (s.policies.fares === "above" ? 5 : 0) +
    (s.policies.fares === "freeze" ? 3 : 0) + 4 * staffFactor(s, "comms") +
    2 * level(s, "info") + designBonus.trust(s) - (s.lines ? Math.max(0, averageCrowding(s) - 108) * 0.25 : 0);
  const morale = 30 + { freeze: -6, steady: 0, expand: 6 }[s.policies.recruitment] +
    { lean: -4, standard: 0, intensive: 3 }[s.policies.maintenance] -
    (sys.crew < 50 ? (50 - sys.crew) * 0.5 : 0) + (sys.culture - 25) * 0.3 +
    Math.max(0, o - 85) * 0.8 + num(s.flags.moraleBase) + 5 * staffFactor(s, "ir") +
    level(s, "college") + (s.union ? (s.union.mood - 50) * 0.08 : 0);
  const govt = 0.4 * s.stats.trust + 0.25 * s.stats.safety + 0.2 * s.government.railAttitude + 8 -
    (s.cash < 0 ? 20 : 0) + (s.minister ? (s.minister.mood - 50) * 0.12 : 0);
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

function runElection(s: GameState, year: number, baseIncumbentChance: number, railWeight = 1) {
  const p = clamp(baseIncumbentChance + ((s.stats.trust - 50) * 0.004 + (s.stats.govt - 50) * 0.002) * railWeight, 0.02, 0.98);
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
    s.minister = newMinister(s);
    mail(s, senderFor(s, "comms"), "A new Minister", `${winner} has won government. The incoming Transport Minister owes us nothing. Expect Government Confidence to start again from neutral.`);
  }
  s.queue.push({ kind: "election", year, winner, changed: !keeps });
}

// ---------- Quarterly operations report ----------

function opsReport(s: GameState) {
  const h = s.history;
  const prev = h[Math.max(0, h.length - 6)];
  const o = otp(s);
  const trend = o - prev.otp;
  mail(s, senderFor(s, "coo"), "Six-monthly operations report",
    `On-time running is ${Math.round(o)}% (${trend >= 0 ? "up" : "down"} ${Math.abs(Math.round(trend))} points in six months). ` +
    `Safety stands at ${Math.round(s.stats.safety)}, morale at ${Math.round(s.stats.morale)}. ` +
    (s.systems.crew < 45 ? "We are short of crews and cancelling services. " : "") +
    (s.systems.track < 40 ? "Track condition is a growing worry. " : ""),
    trend >= 0 ? "good" : "bad");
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
  if (sys.culture < 90) sys.culture = clamp(sys.culture + 0.06 * level(s, "academy"));
  lineWear(s);
  researchTick(s);
  peopleTick(s);
  for (const k of SYSTEM_STATS) sys[k] = round1(sys[k]);

  // Money.
  s.cash = round1(s.cash + budget(s).net);

  // Projects.
  for (const p of [...s.projects]) {
    const risk = clamp(p.delayRisk * (1 - 0.5 * staffFactor(s, "engineer")), 0, 0.5);
    if (p.monthsLeft > 1 && chance(s, risk)) {
      p.delays += 1;
      if (p.delays === 3) {
        s.news.unshift({ date: { ...s.date }, text: `${p.name} is running late.`, tone: "bad" });
        mail(s, senderFor(s, "engineer"), `${p.name} is slipping`, `${p.name} is now three months behind schedule. Every month late is another month of cost.`, "bad");
      }
      continue;
    }
    p.monthsLeft -= 1;
    if (p.monthsLeft <= 0) {
      s.projects = s.projects.filter((x) => x !== p);
      applyEffects(s, p.onComplete, { tags: p.tags });
      // Half of what a big project adds to the network becomes permanent (new assets, not just a
      // refresh). Routine line works mostly renew what is there, so only a fifth of theirs sticks.
      const keep = p.tags.includes("line") ? 0.2 : 0.5;
      for (const k of ["signalling", "track", "fleet"] as const) {
        const gain = p.onComplete[k];
        if (gain && gain > 0) s.flags[`eq_${k}`] = round1(num(s.flags[`eq_${k}`]) + gain * keep);
      }
      s.completedProjects.push({ id: p.id, name: p.name, date: { ...s.date }, legacy: p.legacy ?? 0 });
      mail(s, senderFor(s, "engineer"), `${p.name} complete`, `${p.name} has been handed over${p.delays ? `, ${p.delays} month${p.delays === 1 ? "" : "s"} late` : " on schedule"}. You should see the benefits from now on.`, "good");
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

  boardDrift(s);
  if (s.date.month === 4 || s.date.month === 10) opsReport(s);
  s.history.push(snapshot(s));
  queueInterrupts(s);
}

function queueInterrupts(s: GameState) {
  if (s.date.month === 1) {
    const grant = capitalGrant(s);
    s.cash = round1(s.cash + grant);
    s.flags.lastGrant = grant;
    s.queue.push({ kind: "audit", year: s.date.year });
    developStaff(s);
    reviewObjectives(s);
  }
  checkContracts(s);

  if (s.mode === "realist") {
    for (const el of ELECTIONS) if (sameMonth(el.date, s.date)) runElection(s, el.date.year, el.incumbentChance, el.railWeight);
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
    const serious = Math.pow((100 - s.stats.safety) / 100, 2) * 0.05 * (1 - 0.4 * staffFactor(s, "safety"));
    const minor = ((100 - otp(s)) / 100) * 0.45;
    let picked: GameEvent | undefined;
    if (chance(s, serious)) picked = pickWeighted(s, eligiblePoolEvents(s, "serious"), (e) => e.weight ?? 1);
    if (!picked && events === 0 && chance(s, minor)) picked = pickWeighted(s, eligiblePoolEvents(s, "minor"), (e) => e.weight ?? 1);
    if (!picked && events === 0 && chance(s, 0.4)) picked = pickWeighted(s, eligiblePoolEvents(s), (e) => e.weight ?? 1);
    if (picked) s.queue.push({ kind: "event", eventId: picked.id });
    if (picked?.incident === "serious") pressConference(s, "incident");
  }

  const isEnd = monthIndex(s.date) >= monthIndex(s.endDate);
  if (!isEnd && [3, 7, 11].includes(s.date.month) && !s.queue.some((q) => q.kind === "press")) pressConference(s, "scheduled");

  if (isEnd) {
    s.queue.push({ kind: "ending" });
  }
}

export function describeDate(s: GameState) {
  return formatDate(s.date, true);
}
