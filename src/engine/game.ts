// Public game API used by the UI, tests and the simulation script.
// Functions take a state and return a new state; the input is never mutated.
import { INITIAL_FLEET } from "../content/fleet";
import { GOVERNMENT_DEFAULTS, START, SLICE_END } from "../content/history";
import { TRAITS } from "../content/traits";
import { addMonths, monthIndex } from "./dates";
import { applyEffects, AppliedDeltas, clamp, costMultiplier, round1 } from "./effects";
import { seedFromString } from "./rng";
import { eventById, snapshot, tickMonth } from "./sim";
import type { Choice, GameDate, GameState, Mode, Policies } from "./types";

export interface NewGameConfig {
  ceoName: string;
  background: string;
  character: string;
  mode: Mode;
  seed?: string | number;
  /** Defaults to the end of the current playable slice. */
  endDate?: GameDate;
}

export function newGame(cfg: NewGameConfig): GameState {
  const seed = typeof cfg.seed === "number" ? cfg.seed >>> 0 : seedFromString(cfg.seed ?? String(Date.now()));
  const s: GameState = {
    version: 1,
    seed,
    rng: seed,
    mode: cfg.mode,
    ceo: { name: cfg.ceoName || "The CEO", background: cfg.background, character: cfg.character },
    date: { ...START },
    endDate: cfg.endDate ?? { ...SLICE_END },
    stats: { safety: 28, trust: 35, morale: 30, govt: 45 },
    systems: { signalling: 40, track: 50, fleet: 45, crew: 55, culture: 15 },
    cash: 300,
    government: { party: "Labor", railAttitude: GOVERNMENT_DEFAULTS.Labor.railAttitude },
    policies: { maintenance: "standard", recruitment: "steady", fares: "cpi" },
    fleet: INITIAL_FLEET.map((f) => ({ ...f })),
    projects: [],
    completedProjects: [],
    flags: {},
    fired: {},
    followUps: [],
    queue: [],
    news: [],
    history: [],
    yearStart: undefined as never,
    over: false,
  };
  for (const id of [cfg.background, cfg.character]) {
    const t = TRAITS[id];
    if (!t) throw new Error(`Unknown trait ${id}`);
    applyEffects(s, t.start, { raw: true });
  }
  s.news = [{ date: { ...s.date }, text: "Waterfall: seven dead after an outbound Tangara derails south of Waterfall station. The CEO has resigned.", tone: "bad" }];
  s.yearStart = snapshot(s);
  s.history.push(snapshot(s));
  // The first month opens with the day-one briefing.
  s.queue.push({ kind: "event", eventId: "day_one" });
  s.fired = {};
  return s;
}

const clone = (s: GameState): GameState => structuredClone(s);

/** Fast-forwards month by month until something needs the player (or the game ends). */
export function advance(state: GameState, maxMonths = 120): GameState {
  const s = clone(state);
  if (s.over || s.queue.length) return s;
  for (let i = 0; i < maxMonths && !s.queue.length; i++) tickMonth(s);
  return s;
}

export function currentInterrupt(s: GameState) {
  return s.queue[0];
}

export function choiceAvailable(s: GameState, c: Choice): boolean {
  return c.available ? c.available(s) : true;
}

export interface ChoiceResult {
  state: GameState;
  applied: AppliedDeltas;
  outcome?: string;
}

/** Resolves the current event card with the chosen option. */
export function choose(state: GameState, choiceIndex: number): ChoiceResult {
  const s = clone(state);
  const top = s.queue[0];
  if (!top || top.kind !== "event") throw new Error("No event to choose for");
  const ev = eventById(top.eventId);
  const choice = ev.choices[choiceIndex];
  if (!choice) throw new Error(`Bad choice ${choiceIndex} for ${ev.id}`);
  if (!choiceAvailable(s, choice)) throw new Error(`Choice not available: ${choice.label}`);

  const tags = [...(choice.tags ?? []), ev.category];
  const applied = choice.effects ? applyEffects(s, choice.effects, { tags }) : {};

  if (choice.project) {
    const p = choice.project;
    const total = p.totalCost * costMultiplier(s, [...(p.tags ?? []), ...tags, "project"]);
    s.projects.push({
      id: p.id,
      name: p.name,
      tags: p.tags ?? [],
      monthsTotal: p.months,
      monthsLeft: p.months,
      monthlyCost: round1(total / p.months),
      delayRisk: p.delayRisk ?? 0.05,
      delays: 0,
      startedOn: { ...s.date },
      onComplete: p.onComplete,
      legacy: p.legacy,
    });
    s.news.unshift({ date: { ...s.date }, text: `Project started: ${p.name} ($${Math.round(total)}M over ${p.months} months).`, tone: "neutral" });
  }
  if (choice.followUp) {
    s.followUps.push({ eventId: choice.followUp.eventId, date: addMonths(s.date, choice.followUp.inMonths) });
  }
  s.news.unshift({ date: { ...s.date }, text: `${ev.title}: ${choice.label}.`, tone: "neutral" });
  (s.fired[ev.id] ??= []).push({ ...s.date });
  s.queue.shift();
  return { state: s, applied, outcome: choice.outcome };
}

/** Dismisses an audit or election card. */
export function acknowledge(state: GameState): GameState {
  const s = clone(state);
  const top = s.queue[0];
  if (!top) return s;
  if (top.kind === "ending") {
    s.over = true;
    return s;
  }
  if (top.kind === "event") throw new Error("Events need a choice");
  if (top.kind === "audit") s.yearStart = snapshot(s);
  s.queue.shift();
  return s;
}

export function setPolicies(state: GameState, policies: Partial<Policies>): GameState {
  const s = clone(state);
  s.policies = { ...s.policies, ...policies };
  return s;
}

/** Renames a train class. The real model name is kept in `model`. Empty name restores it. */
export function renameFleetClass(state: GameState, id: string, name: string): GameState {
  const s = clone(state);
  const f = s.fleet.find((x) => x.id === id);
  if (!f) return s;
  f.model ??= f.name;
  const clean = name.trim().slice(0, 60);
  f.name = clean || f.model;
  return s;
}

export function isPastEnd(s: GameState) {
  return monthIndex(s.date) > monthIndex(s.endDate);
}

// ---------- Save files ----------

export const SAVE_KEY = "cityrail.save.v1";

export function serialize(s: GameState): string {
  return JSON.stringify(s);
}

export function deserialize(text: string): GameState {
  const s = JSON.parse(text) as GameState;
  if (s.version !== 1 || !s.stats || !s.date) throw new Error("Not a CityRail save file");
  for (const k of Object.keys(s.stats) as (keyof typeof s.stats)[]) s.stats[k] = clamp(s.stats[k]);
  return s;
}
