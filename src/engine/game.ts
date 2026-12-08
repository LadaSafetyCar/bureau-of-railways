// Public game API used by the UI, tests and the simulation script.
// Functions take a state and return a new state; the input is never mutated.
import { INITIAL_FLEET } from "../content/fleet";
import { GOVERNMENT_DEFAULTS, LABOR_SINCE, START, SLICE_END } from "../content/history";
import { TRAITS } from "../content/traits";
import { monthIndex, sameMonth } from "./dates";
import { applyEffects, AppliedDeltas, clamp } from "./effects";
import { seedFromString } from "./rng";
import { applyChoice, startProject } from "./choices";
export { startProject };
import { eventById, snapshot, tickMonth } from "./sim";
import { setObjectives } from "./board";
import { fire, hire, initialTeam, mail, renewContract, searchCandidates, senderFor } from "./staff";
import { designFrozen, orderBlocked, orderSpec, rateDesign } from "./trains";
import { facilityBlocked, facilitySpec, initialFacilities, startResearch } from "./hq";
import { initialLines, lineWorkBlocked, lineWorkSpec, type LineWork } from "./lines";
import { adjustUnion, answerPress, doAction, newMinister, newUnionLeader, type PeopleAction } from "./people";
import type { FacilityId, PressTone, Role, TrainDesign } from "./types";
import type { Choice, Delegation, GameDate, GameState, Mode, Offer, OpsPlan, Remit } from "./types";
import { DEFAULT_PLAN, initialWorkforce, normalisePlan, planFromPolicies } from "./plan";
import { DEFAULT_DELEGATION } from "./delegation";
import { makeOffer, type OfferResult } from "./negotiation";
import { MEMOS } from "../content/memos";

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
    government: { party: "Labor", railAttitude: GOVERNMENT_DEFAULTS.Labor.railAttitude, since: LABOR_SINCE },
    railShocks: [],
    plan: { ...DEFAULT_PLAN },
    workforce: initialWorkforce(START),
    delegation: structuredClone(DEFAULT_DELEGATION),
    deals: [],
    fleet: INITIAL_FLEET.map((f) => ({ ...f })),
    designs: [],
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
    staff: {} as GameState["staff"],
    candidates: {},
    inbox: [],
    nextMessageId: 1,
    board: { confidence: 40, objectives: [], lastReview: [] },
    lines: initialLines(),
    facilities: initialFacilities(),
    research: { done: [] },
    minister: undefined as never,
    union: undefined as never,
    cooldowns: {},
  };
  for (const id of [cfg.background, cfg.character]) {
    const t = TRAITS[id];
    if (!t) throw new Error(`Unknown trait ${id}`);
    applyEffects(s, t.start, { raw: true });
  }
  s.news = [{ date: { ...s.date }, text: "Waterfall: seven dead after an outbound Tangara derails south of Waterfall station. The CEO has resigned.", tone: "bad" }];
  s.staff = initialTeam(s);
  s.minister = newMinister(s);
  s.union = newUnionLeader(s);
  setObjectives(s);
  for (const m of MEMOS) {
    if (sameMonth(m.date, s.date)) mail(s, senderFor(s, m.role), m.subject, typeof m.body === "function" ? m.body(s) : m.body, m.tone ?? "neutral");
  }
  mail(s, "Chair of the RailCorp Board", "Welcome, and our expectations",
    "Thank you for taking this on at the worst possible moment. The Board will review your performance every January. " +
    "For this first year we expect you to:\n\n" + s.board.objectives.map((o) => `• ${o.text}`).join("\n") +
    "\n\nYou have no Head of Safety: your predecessor's appointee resigned with them. We suggest you fix that first.", "neutral");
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

  const applied = applyChoice(s, ev, choice);
  s.news.unshift({ date: { ...s.date }, text: `${ev.title}: ${choice.label}.`, tone: "neutral" });
  s.queue.shift();
  return { state: s, applied, outcome: choice.outcome };
}

/** Dismisses an audit or election card. */
export function acknowledge(state: GameState): GameState {
  const s = clone(state);
  const top = s.queue[0];
  if (!top) return s;
  if (top.kind === "ending" || top.kind === "sacked") {
    s.over = true;
    return s;
  }
  if (top.kind === "event") throw new Error("Events need a choice");
  if (top.kind === "contract") throw new Error("Contracts need a decision");
  if (top.kind === "press") throw new Error("Press conferences need answers");
  if (top.kind === "audit") s.yearStart = snapshot(s);
  s.queue.shift();
  return s;
}

/** Renew or release an executive whose contract has ended. */
export function decideContract(state: GameState, renew: boolean): GameState {
  const s = clone(state);
  const top = s.queue[0];
  if (top?.kind !== "contract") throw new Error("No contract decision pending");
  const role = (Object.keys(s.staff) as Role[]).find((r) => s.staff[r]?.id === top.staffId);
  if (role) renewContract(s, role, renew);
  s.queue.shift();
  return s;
}

export function startLineWork(state: GameState, lineId: string, work: LineWork): GameState {
  const s = clone(state);
  const blocked = lineWorkBlocked(s, lineId, work);
  if (blocked) throw new Error(blocked);
  startProject(s, lineWorkSpec(lineId, work));
  return s;
}

export function buildFacility(state: GameState, id: FacilityId): GameState {
  const s = clone(state);
  const blocked = facilityBlocked(s, id);
  const spec = facilitySpec(s, id);
  if (blocked || !spec) throw new Error(blocked ?? "Cannot build");
  startProject(s, spec);
  return s;
}

/** Save a new design or update an unordered one. */
export function saveDesign(state: GameState, d: TrainDesign): GameState {
  const s = clone(state);
  if (designFrozen(s, d.id)) throw new Error("This design has been ordered and can't be changed. Copy it instead.");
  const copy = { id: d.id, name: d.name.trim() || d.id, parts: { ...d.parts } };
  const i = s.designs.findIndex((x) => x.id === d.id);
  if (i >= 0) s.designs[i] = copy;
  else s.designs.push(copy);
  return s;
}

export function deleteDesign(state: GameState, id: string): GameState {
  const s = clone(state);
  if (designFrozen(s, id)) throw new Error("Ordered designs stay on file.");
  s.designs = s.designs.filter((d) => d.id !== id);
  return s;
}

/** Order a fleet of a saved design, optionally retiring the same number of cars of an old class. */
export function orderFleet(state: GameState, designId: string, cars: number, replace?: string): GameState {
  const s = clone(state);
  const d = s.designs.find((x) => x.id === designId);
  if (!d) throw new Error("No such design");
  const blocked = orderBlocked(s, d, cars);
  if (blocked) throw new Error(blocked);
  const spec = orderSpec(s, d, cars, replace);
  const r = rateDesign(d);
  startProject(s, spec);
  if (r.govt) applyEffects(s, { govt: r.govt }, { tags: ["fleet"] });
  if (r.family === "Hyundai Rotem") adjustUnion(s, -4, `You sent the ${d.name} order overseas`);
  else if (r.govt > 0) adjustUnion(s, 2, `You kept the ${d.name} order local`);
  mail(s, senderFor(s, "engineer"), `${d.name} ordered`,
    `We've placed an order for ${cars} cars of ${d.name}. First deliveries in about ${spec.months} months.` +
    (r.newParts ? ` It uses ${r.newParts} part${r.newParts === 1 ? "" : "s"} from our own lab, so there is some risk of delay.` : ""), "neutral");
  return s;
}

export function beginResearch(state: GameState, id: string): GameState {
  const s = clone(state);
  startResearch(s, id);
  return s;
}

export function peopleAction(state: GameState, a: PeopleAction): { state: GameState; message: string } {
  const s = clone(state);
  const message = doAction(s, a);
  return { state: s, message };
}

export function answerPressConference(state: GameState, tones: PressTone[]) {
  const s = clone(state);
  const r = answerPress(s, tones);
  return { state: s, ...r };
}

export function findCandidates(state: GameState, role: Role): GameState {
  const s = clone(state);
  searchCandidates(s, role);
  return s;
}

export function hireCandidate(state: GameState, role: Role, candidateId: string): GameState {
  const s = clone(state);
  hire(s, role, candidateId);
  return s;
}

export function sackStaff(state: GameState, role: Role): GameState {
  const s = clone(state);
  fire(s, role);
  return s;
}

export function markRead(state: GameState, id?: number): GameState {
  const s = clone(state);
  for (const m of s.inbox) if (id === undefined || m.id === id) m.read = true;
  return s;
}

/** Change any of the operating plan's dials. Values are clamped to their ranges. */
export function setPlan(state: GameState, plan: Partial<OpsPlan>): GameState {
  const s = clone(state);
  s.plan = normalisePlan(plan, s.plan);
  return s;
}

/** Hand a remit to its executive under a stance, or take it back personally. */
export function setDelegation(state: GameState, remit: Remit, d: Partial<Delegation>): GameState {
  const s = clone(state);
  s.delegation[remit] = { ...s.delegation[remit], ...d };
  return s;
}

/** Put an offer to the union at the bargaining table. */
export function submitOffer(state: GameState, o: Offer): { state: GameState } & OfferResult {
  const s = clone(state);
  const r = makeOffer(s, o);
  return { state: s, ...r };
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
  // Saves from before staff and the Board existed.
  if (!s.staff) {
    s.staff = initialTeam(s);
    s.candidates = {};
    s.inbox = [];
    s.nextMessageId = 1;
    s.board = { confidence: 40, objectives: [], lastReview: [] };
    setObjectives(s);
  }
  // Saves from before lines, HQ and personalities existed.
  s.lines ??= initialLines();
  s.facilities ??= initialFacilities();
  s.research ??= { done: [] };
  s.minister ??= newMinister(s);
  s.union ??= newUnionLeader(s);
  s.cooldowns ??= {};
  s.designs ??= [];
  s.railShocks ??= [];
  // Saves from before the operating plan (v0.6): map the old policies onto the dials.
  if (!s.plan) {
    s.plan = planFromPolicies(s.policies, s.flags);
    s.workforce = initialWorkforce(s.date);
    s.delegation = structuredClone(DEFAULT_DELEGATION);
    s.deals = [];
    delete s.policies;
    s.queue = s.queue.filter((q) => !(q.kind === "event" && ["strike", "eba_2004", "driver_shortage", "timetable_2005"].includes(q.eventId)));
  }
  s.government.since ??= s.government.party === "Labor" ? LABOR_SINCE : 2003;
  for (const k of Object.keys(s.stats) as (keyof typeof s.stats)[]) s.stats[k] = clamp(s.stats[k]);
  return s;
}
