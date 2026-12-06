// Core data types for the CityRail simulation.
// Everything in GameState is plain JSON so a save file is just JSON.stringify(state).

export type Mode = "realist" | "tycoon";

/** The four headline stats shown to the player as exact numbers (0-100). */
export type HeadlineStat = "safety" | "trust" | "morale" | "govt";

/** Hidden network systems (0-100). The player only sees them as bands. */
export type SystemStat = "signalling" | "track" | "fleet" | "crew" | "culture";

export type AnyStat = HeadlineStat | SystemStat;

export const HEADLINE_STATS: HeadlineStat[] = ["safety", "trust", "morale", "govt"];
export const SYSTEM_STATS: SystemStat[] = ["signalling", "track", "fleet", "crew", "culture"];

/** A year-month pair. month is 1-12. */
export interface GameDate {
  year: number;
  month: number;
}

export type Party = "Labor" | "Coalition";

export interface Government {
  party: Party;
  /** How much the government of the day backs rail spending, 0-100. */
  railAttitude: number;
  /** Year the party took office. */
  since: number;
}

export type MaintenancePolicy = "lean" | "standard" | "intensive";
export type RecruitmentPolicy = "freeze" | "steady" | "expand";
export type FarePolicy = "freeze" | "cpi" | "above";

/** Old three-way policies, kept only so pre-v0.6 saves can be migrated to an OpsPlan. */
export interface Policies {
  maintenance: MaintenancePolicy;
  recruitment: RecruitmentPolicy;
  fares: FarePolicy;
}

/**
 * The monthly operating plan: the dials the player manages, like tactics in Football Manager
 * or a car setup in Motorsport Manager. Outcomes come from these settings, not from picking an option.
 */
export interface OpsPlan {
  /** Timetable: peak services as % of the 2003 timetable (85-115). */
  serviceLevel: number;
  /** Timetable: recovery time built into running times, % (0-8). */
  recovery: number;
  /** Maintenance: track and signals budget, $M a month. */
  infraBudget: number;
  /** Maintenance: fleet budget, $M a month. */
  fleetBudget: number;
  /** Maintenance: weekend trackwork closures booked per month across the network (0-6). */
  possessions: number;
  /** Workforce: trainee drivers and guards taken on each month. */
  intake: number;
  /** Workforce: overtime cap, hours per crew member per week. */
  overtimeCap: number;
  /** Workforce: training days per crew member per year. */
  training: number;
  /** Budget: safety programme, $M a month. */
  safetyBudget: number;
  /** Budget: cleaning, station staff and passenger information, $M a month. */
  customerBudget: number;
  /** Budget: fares change versus inflation, % (-5 to +10). */
  fareChange: number;
}

export interface Workforce {
  /** Qualified drivers and guards. */
  crews: number;
  /** Trainees in the pipeline and the month index they qualify. */
  pipeline: { ready: number; n: number }[];
  /** 0-100, driven by overtime against how short-staffed rosters are. */
  fatigue: number;
}

/** Areas an executive can run for you under standing orders. */
export type Remit = "operations" | "media" | "industrial" | "finance" | "politics" | "safety";
export type Stance = "safety" | "service" | "cost" | "reputation" | "workforce";

export interface Delegation {
  personal: boolean;
  stance: Stance;
}

export interface Offer {
  /** Annual pay rise, %. */
  wage: number;
  /** Rostering flexibility asked of crews: 0 none, 1 some, 2 full. */
  flexibility: number;
  /** Hard limits on hours (caps overtime at 10 h a week for the deal). */
  fatigueLimits: boolean;
  /** Length of the deal in years. */
  years: number;
}

/** A pay negotiation at the bargaining table. */
export interface Negotiation {
  title: string;
  /** What the union is asking for. */
  claim: Offer;
  opened: GameDate;
  deadline: GameDate;
  /** Offers made this month index (one offer a month). */
  lastOfferMonth?: number;
  offers: number;
  status: "open" | "action";
  /** Months of industrial action so far. */
  actionMonths: number;
}

export interface FleetClass {
  id: string;
  name: string;
  /** The real model name, kept when the player renames the class. */
  model?: string;
  /** Manufacturer family, used for the "zoo fleet" penalty. */
  family: string;
  cars: number;
  /** Average build year, used for ageing. */
  builtYear: number;
  role: string;
  /** Ratings of a fleet the player designed. Off-the-shelf classes count as 50 across the board. */
  design?: DesignStats;
}

export interface DesignStats {
  capacity: number;
  reliability: number;
  comfort: number;
  dwell: number;
  safety: number;
  /** $M a month saved per 100 cars. */
  energy?: number;
}

/** A train the player designed in the train designer. Parts are keyed by slot. */
export interface TrainDesign {
  id: string;
  name: string;
  parts: Record<string, string>;
}

export interface Project {
  id: string;
  name: string;
  tags: string[];
  monthsTotal: number;
  monthsLeft: number;
  /** $M per month while running. */
  monthlyCost: number;
  /** Chance per month (0-1) that the project slips by a month. */
  delayRisk: number;
  delays: number;
  startedOn: GameDate;
  onComplete: Effects;
  /** Major projects count toward the end-of-game legacy bonus. */
  legacy?: number;
}

export interface NewsItem {
  date: GameDate;
  text: string;
  tone: "good" | "bad" | "neutral";
}

export interface Snapshot {
  date: GameDate;
  safety: number;
  trust: number;
  morale: number;
  govt: number;
  cash: number;
  otp: number;
}

/** Something that stops the fast-forward and needs the player. */
export type Interrupt =
  | { kind: "event"; eventId: string }
  | { kind: "audit"; year: number }
  | { kind: "election"; year: number; winner: Party; changed: boolean; share?: number; parts?: { label: string; value: number }[] }
  | { kind: "board"; year: number }
  | { kind: "contract"; staffId: string }
  | { kind: "sacked" }
  | { kind: "press"; questions: PressQuestion[]; reason: string }
  | { kind: "ending" };

// ---------- People ----------

export type Role = "coo" | "engineer" | "cfo" | "safety" | "ir" | "comms";

export interface Staff {
  id: string;
  name: string;
  role: Role;
  age: number;
  /** Football Manager style attributes, 1-20. */
  attributes: Record<string, number>;
  /** $k per year. */
  salary: number;
  contractUntil: GameDate;
  joined: GameDate;
}

export interface InboxMessage {
  id: number;
  date: GameDate;
  from: string;
  subject: string;
  body: string;
  read: boolean;
  tone?: "good" | "bad" | "neutral";
}

export interface BoardObjective {
  id: string;
  text: string;
  /** Which figure is checked, and the threshold. */
  metric: "otp" | "safety" | "trust" | "morale" | "govt" | "cash";
  target: number;
  result?: "met" | "failed";
}

export interface Ceo {
  name: string;
  background: string;
  character: string;
}

export interface GameState {
  version: 1;
  seed: number;
  rng: number;
  mode: Mode;
  ceo: Ceo;
  date: GameDate;
  /** Final month of play (inclusive). */
  endDate: GameDate;
  stats: Record<HeadlineStat, number>;
  systems: Record<SystemStat, number>;
  /** Cash reserve in $M. */
  cash: number;
  government: Government;
  /** @deprecated pre-v0.6 saves only; use plan. */
  policies?: Policies;
  plan: OpsPlan;
  workforce: Workforce;
  delegation: Record<Remit, Delegation>;
  negotiation?: Negotiation;
  /** Settled enterprise agreements, newest first. */
  deals: { date: GameDate; offer: Offer; untilYear: number }[];
  fleet: FleetClass[];
  designs: TrainDesign[];
  /** Rail news that moves votes and fades over 18 months. */
  railShocks: { date: GameDate; swing: number; text: string }[];
  projects: Project[];
  completedProjects: { id: string; name: string; date: GameDate; legacy: number }[];
  flags: Record<string, number | boolean | string>;
  /** eventId -> list of dates it fired. */
  fired: Record<string, GameDate[]>;
  /** Events scheduled by earlier choices: eventId -> date. */
  followUps: { eventId: string; date: GameDate }[];
  queue: Interrupt[];
  news: NewsItem[];
  history: Snapshot[];
  /** Last fiscal year summary figures, used by the January audit. */
  yearStart: Snapshot;
  over: boolean;
  /** Executive team by role; null is a vacancy. */
  staff: Record<Role, Staff | null>;
  /** Shortlists from the headhunter, by role. */
  candidates: Partial<Record<Role, Staff[]>>;
  inbox: InboxMessage[];
  nextMessageId: number;
  board: {
    confidence: number;
    objectives: BoardObjective[];
    /** Previous year's objectives with results. */
    lastReview: BoardObjective[];
  };
  /** Why the game ended early, if it did. */
  sackedReason?: string;
  lines: Record<string, LineState>;
  facilities: Record<FacilityId, number>;
  research: { done: string[]; current?: { id: string; monthsLeft: number } };
  minister: Personality;
  union: Personality;
  /** Last month the player used each once-a-quarter action, by action id. */
  cooldowns: Record<string, number>;
}

/**
 * A change to the game. Numbers are deltas.
 * Positive changes to headline stats get harder as the stat climbs.
 */
export interface Effects {
  safety?: number;
  trust?: number;
  morale?: number;
  govt?: number;
  signalling?: number;
  track?: number;
  fleet?: number;
  crew?: number;
  culture?: number;
  /** $M, negative is spending. */
  cash?: number;
  railAttitude?: number;
  flags?: Record<string, number | boolean | string>;
  addFleet?: FleetClass[];
  retireFleet?: { id: string; cars: number }[];
  news?: { text: string; tone: NewsItem["tone"] };
  /** Changes to one line's own condition. */
  line?: { id: string; track?: number; signalling?: number; services?: number; stations?: number };
  /** Raise a facility by one level. */
  facility?: FacilityId;
  /** Mark a research item complete. */
  research?: string;
  /** Changes to the Minister's mood and the union relationship. */
  ministerMood?: number;
  unionRelation?: number;
}

// ---------- Lines ----------

export interface LineState {
  /** Offsets from the network-wide track and signalling condition. */
  track: number;
  signalling: number;
  /** Extra peak services added by the player. */
  services: number;
}

// ---------- HQ and R&D ----------

export type FacilityId = "control" | "college" | "lab" | "depots" | "academy" | "info";

// ---------- People outside the company ----------

export interface Personality {
  name: string;
  title: string;
  trait: string;
  /** 0-100. Minister: mood toward you. Union: relationship with you. */
  mood: number;
  /** Things they remember, newest first. */
  memory: { date: GameDate; text: string; good: boolean }[];
}

export type PressTone = "confident" | "honest" | "deflect";

export interface PressQuestion {
  id: string;
  topic: "otp" | "safety" | "crowding" | "industrial" | "money" | "projects" | "incident";
  text: string;
}

export interface ProjectSpec {
  id: string;
  name: string;
  tags?: string[];
  months: number;
  /** Total cost in $M, spread evenly across the months. */
  totalCost: number;
  delayRisk?: number;
  onComplete: Effects;
  legacy?: number;
}

export interface Choice {
  label: string;
  /** Short line shown under the label, e.g. the trade-off. */
  detail?: string;
  /** Tags let traits modify outcomes, e.g. "transparency", "negotiation", "import". */
  tags?: string[];
  /** Upfront effects. */
  effects?: Effects;
  /** Start a multi-month project. */
  project?: ProjectSpec;
  /** Schedule another event N months later. */
  followUp?: { eventId: string; inMonths: number };
  /** Choice only offered if this returns true. */
  available?: (s: GameState) => boolean;
  /** Shown instead of hiding when unavailable. */
  lockedReason?: string;
  /** Text shown after choosing. */
  outcome?: string;
}

export type EventCategory =
  | "crisis"
  | "politics"
  | "industrial"
  | "operations"
  | "safety"
  | "tender"
  | "finance"
  | "media"
  | "history";

export interface Bid {
  model: string;
  maker: string;
  pros: string[];
  cons: string[];
}

export interface GameEvent {
  id: string;
  title: string;
  category: EventCategory;
  modes?: Mode[];
  /** Only appears when queued by the game or a follow-up, never from the random pool. */
  manual?: boolean;
  /** Fires in this exact month (if conditions hold). */
  date?: GameDate;
  /** For pool events: earliest and latest dates it can appear. */
  window?: { from: GameDate; to: GameDate };
  /** Pool events only fire if this returns true. */
  condition?: (s: GameState) => boolean;
  /** Relative chance among pool events. */
  weight?: number;
  /** Can it fire more than once? Default false. */
  repeatable?: boolean;
  /** Minimum months between repeats. */
  cooldown?: number;
  /** Severity band for random incidents. */
  incident?: "minor" | "serious";
  body: string | ((s: GameState) => string);
  /** Optional tender bids table, shown above the choices. */
  bids?: Bid[];
  engineeringNote?: string;
  choices: Choice[];
}

export interface Trait {
  id: string;
  name: string;
  kind: "background" | "character";
  blurb: string;
  start: Effects;
  /** Multipliers on positive gains for a stat. */
  gainMultiplier?: Partial<Record<AnyStat, number>>;
  /** Multipliers on cash costs for choices or projects carrying a tag. */
  costMultiplier?: Record<string, number>;
  /** Multipliers on positive effects for choices carrying a tag. */
  tagBonus?: Record<string, number>;
  /** Multiplier on all negative headline-stat shocks (e.g. 0.8 = 20% softer). */
  shockMultiplier?: number;
}
