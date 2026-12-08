// The executive team: named people with 1-20 attributes who quietly shape results,
// like staff in Football Manager. Everything here is deterministic (seeded).
import { addMonths, formatDate, monthsBetween } from "./dates";
import { clamp, round1 } from "./effects";
import { chance, nextRandom } from "./rng";
import type { Choice, GameEvent, GameState, Role, Staff } from "./types";

export const ROLES: Role[] = ["coo", "engineer", "cfo", "safety", "ir", "comms"];

export const ROLE_INFO: Record<Role, { title: string; short: string; attrs: string[]; effect: string }> = {
  coo: { title: "Chief Operating Officer", short: "COO", attrs: ["Operations", "Planning", "Crisis Handling"], effect: "On-time running and handling of operational meltdowns." },
  engineer: { title: "Chief Engineer", short: "Engineer", attrs: ["Technical", "Project Management", "Innovation"], effect: "Project delays, and how well track and signalling hold up." },
  cfo: { title: "Chief Financial Officer", short: "CFO", attrs: ["Finance", "Negotiation", "Prudence"], effect: "Monthly budget and the price you pay in tenders." },
  safety: { title: "Head of Safety", short: "Safety", attrs: ["Risk Judgement", "Regulation", "Investigation"], effect: "Safety drift and the chance of serious incidents." },
  ir: { title: "Industrial Relations Director", short: "IR", attrs: ["Negotiation", "Rapport", "Toughness"], effect: "Workforce morale and how hard industrial shocks hit." },
  comms: { title: "Communications Director", short: "Comms", attrs: ["Media", "Politics", "Crisis Handling"], effect: "Public trust and how hard media storms hit." },
};

const GENERAL = ["Leadership", "Judgement"];

/** Which executive brings each kind of event to your desk. */
export const CATEGORY_ROLE: Record<string, Role> = {
  crisis: "coo", operations: "coo", politics: "comms", media: "comms", industrial: "ir",
  safety: "safety", tender: "engineer", finance: "cfo", history: "comms",
};

const FIRST = [
  "Margaret", "David", "Priya", "Stephen", "Helen", "Tran", "Robert", "Fiona", "Andrew", "Kylie", "Michael", "Leila",
  "Graham", "Sophie", "Nick", "Deborah", "Rajesh", "Catherine", "Paul", "Mei", "Brendan", "Angela", "Tom", "Yusuf",
  "Gillian", "Warwick", "Nadia", "Peter", "Rhonda", "Chris", "Ingrid", "Sam", "Lachlan", "Joanne", "Hamish", "Rosa",
];
const LAST = [
  "Kowalski", "Nguyen", "Fitzgerald", "Papadopoulos", "Chen", "O'Brien", "Sharma", "MacLeod", "Rossi", "Thompson",
  "Haddad", "Walsh", "Kerr", "Lim", "Brennan", "Okafor", "Delaney", "Morrison", "Patel", "Novak", "Baxter",
  "Tanaka", "Gallagher", "Hughes", "Stavros", "Ahmed", "Kingsley", "Doyle", "Santos", "Whitlam-Ross", "Fraser",
];

function pick<T>(s: GameState, list: T[]): T {
  return list[Math.floor(nextRandom(s) * list.length)];
}

/** Rough 1-20 roll centred on `mean`. */
function roll(s: GameState, mean: number, spread = 4): number {
  const r = (nextRandom(s) + nextRandom(s) + nextRandom(s)) / 3; // bell-ish
  return Math.round(clamp(mean + (r - 0.5) * 2 * spread, 1, 20));
}

export function generateStaff(s: GameState, role: Role, mean: number): Staff {
  const attributes: Record<string, number> = {};
  for (const a of [...ROLE_INFO[role].attrs, ...GENERAL]) attributes[a] = roll(s, mean);
  const quality = Object.values(attributes).reduce((n, v) => n + v, 0) / 5;
  return {
    id: `${role}-${s.date.year}${s.date.month}-${Math.floor(nextRandom(s) * 1e6)}`,
    name: `${pick(s, FIRST)} ${pick(s, LAST)}`,
    role,
    age: 38 + Math.floor(nextRandom(s) * 24),
    attributes,
    salary: Math.round(220 + quality * 28 + nextRandom(s) * 40),
    contractUntil: addMonths(s.date, 36 + Math.floor(nextRandom(s) * 3) * 12),
    joined: { ...s.date },
  };
}

/** The team you inherit the morning after Waterfall: mediocre, and no Head of Safety. */
export function initialTeam(s: GameState): Record<Role, Staff | null> {
  const team = {} as Record<Role, Staff | null>;
  for (const r of ROLES) team[r] = r === "safety" ? null : generateStaff(s, r, 9);
  return team;
}

export function rating(st: Staff | null | undefined): number {
  if (!st) return 4; // a vacancy is worse than a poor appointment
  const v = Object.values(st.attributes);
  return v.reduce((n, x) => n + x, 0) / v.length;
}

/** -0.6 (vacant) .. 0 (average, 10) .. +1 (world class, 20). */
export function staffFactor(s: GameState, role: Role): number {
  return (rating(s.staff?.[role]) - 10) / 10;
}

export function stars(r: number): string {
  const n = Math.round(r / 4);
  return "★".repeat(n) + "☆".repeat(5 - n);
}

export function personality(st: Staff): string {
  const [top] = Object.entries(st.attributes).sort((a, b) => b[1] - a[1]);
  const map: Record<string, string> = {
    Operations: "Lives in the control room", Planning: "Methodical planner", "Crisis Handling": "Calm under fire",
    Technical: "Engineer's engineer", "Project Management": "Delivers on time", Innovation: "Restless innovator",
    Finance: "Numbers person", Negotiation: "Hard bargainer", Prudence: "Cautious with money",
    "Risk Judgement": "Sees trouble coming", Regulation: "Knows the rulebook cold", Investigation: "Digs until the truth comes out",
    Rapport: "Trusted on the shop floor", Toughness: "Doesn't blink", Media: "Natural on camera", Politics: "Reads Macquarie Street",
    Leadership: "Born leader", Judgement: "Sound judgement",
  };
  return map[top[0]] ?? "Professional";
}

export function annualSalaries(s: GameState): number {
  return ROLES.reduce((n, r) => n + (s.staff[r]?.salary ?? 0), 0);
}

// ---------- Inbox ----------

export function mail(s: GameState, from: string, subject: string, body: string, tone: "good" | "bad" | "neutral" = "neutral") {
  s.inbox.unshift({ id: s.nextMessageId++, date: { ...s.date }, from, subject, body, read: false, tone });
  if (s.inbox.length > 80) s.inbox.length = 80;
}

export function senderFor(s: GameState, role: Role): string {
  const st = s.staff[role];
  return st ? `${st.name}, ${ROLE_INFO[role].short}` : `Office of the CEO (no ${ROLE_INFO[role].title})`;
}

// ---------- Hiring and firing ----------

/** Candidate quality follows your reputation: a failing railway attracts weaker applicants. */
export function reputation(s: GameState): number {
  return (s.stats.trust + s.stats.govt + s.board.confidence) / 3;
}

export function searchCandidates(s: GameState, role: Role) {
  const mean = 7 + reputation(s) / 10; // 10 at reputation 30, 15 at 80
  s.candidates[role] = [0, 1, 2].map((i) => generateStaff(s, role, mean + (i - 1) * 1.5));
  s.cash = round1(s.cash - 0.3); // headhunter fee
}

/** Payout owed to sack someone: the rest of their contract, capped at a year. */
export function severance(s: GameState, st: Staff): number {
  const months = Math.max(0, Math.min(12, monthsBetween(s.date, st.contractUntil)));
  return round1((st.salary / 1000) * (months / 12));
}

export function fire(s: GameState, role: Role) {
  const st = s.staff[role];
  if (!st) return;
  s.cash = round1(s.cash - severance(s, st));
  s.stats.morale = round1(clamp(s.stats.morale - 1));
  s.staff[role] = null;
  s.news.unshift({ date: { ...s.date }, text: `${st.name} leaves as ${ROLE_INFO[role].title}.`, tone: "neutral" });
}

export function hire(s: GameState, role: Role, candidateId: string) {
  const c = s.candidates[role]?.find((x) => x.id === candidateId);
  if (!c) throw new Error("No such candidate");
  if (s.staff[role]) fire(s, role);
  s.staff[role] = { ...c, joined: { ...s.date }, contractUntil: addMonths(s.date, 48) };
  s.cash = round1(s.cash - c.salary / 4000); // sign-on: a quarter's salary
  delete s.candidates[role];
  s.news.unshift({ date: { ...s.date }, text: `${c.name} appointed ${ROLE_INFO[role].title}.`, tone: "good" });
  mail(s, senderFor(s, role), "Reporting for duty", `Thank you for the appointment. My first priority is ${ROLE_INFO[role].effect.toLowerCase()}`, "good");
}

/** Monthly: contracts that end this month need a decision. */
export function checkContracts(s: GameState) {
  for (const r of ROLES) {
    const st = s.staff[r];
    if (st && monthsBetween(s.date, st.contractUntil) <= 0) s.queue.push({ kind: "contract", staffId: st.id });
  }
}

export function renewContract(s: GameState, role: Role, renew: boolean) {
  const st = s.staff[role];
  if (!st) return;
  if (renew) {
    st.salary = Math.round(st.salary * 1.1);
    st.contractUntil = addMonths(s.date, 36);
    s.news.unshift({ date: { ...s.date }, text: `${st.name} signs a new three-year contract.`, tone: "neutral" });
  } else {
    s.staff[role] = null;
    s.news.unshift({ date: { ...s.date }, text: `${st.name}'s contract is not renewed.`, tone: "neutral" });
  }
}

/** Small yearly attribute changes: good people grow, older people plateau. */
export function developStaff(s: GameState) {
  for (const r of ROLES) {
    const st = s.staff[r];
    if (!st) continue;
    st.age += 1;
    for (const k of Object.keys(st.attributes)) {
      const grow = st.age < 50 ? 0.35 : 0.15;
      const decline = st.age > 60 ? 0.3 : 0.08;
      if (chance(s, grow)) st.attributes[k] = Math.min(20, st.attributes[k] + 1);
      else if (chance(s, decline)) st.attributes[k] = Math.max(1, st.attributes[k] - 1);
    }
  }
}

// ---------- Advice ----------

const FOCUS: Record<Role, Record<string, number>> = {
  coo: { trust: 1, safety: 1, crew: 0.6, fleet: 0.6, track: 0.5, cash: 0.05 },
  engineer: { safety: 1, signalling: 1, track: 1, fleet: 1, cash: 0.04 },
  cfo: { cash: 0.25, govt: 0.8, trust: 0.4 },
  safety: { safety: 1.6, culture: 1.2, trust: 0.4, cash: 0.02 },
  ir: { morale: 1.5, crew: 1, trust: 0.4, cash: 0.04 },
  comms: { trust: 1.4, govt: 1, morale: 0.3, cash: 0.04 },
};

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

export function valueOf(c: Choice, focus: Record<string, number>): number {
  let v = 0;
  const add = (eff: Record<string, unknown> | undefined, scale: number) => {
    if (!eff) return;
    for (const [k, w] of Object.entries(focus)) {
      const x = eff[k];
      if (typeof x === "number") v += x * w * scale;
    }
  };
  add(c.effects as Record<string, unknown>, 1);
  if (c.project) {
    add(c.project.onComplete as Record<string, unknown>, 0.6);
    v -= c.project.totalCost * (focus.cash ?? 0.03);
  }
  return v;
}

export interface Advice {
  from: string;
  role: Role;
  choiceIndex: number;
  confidence: "certain" | "fairly sure" | "unsure";
}

/**
 * The relevant executive recommends an option. Better Judgement means less noise.
 * A vacancy means no advice at all.
 */
export function advise(s: GameState, ev: GameEvent, available: boolean[]): Advice | null {
  const role = CATEGORY_ROLE[ev.category] ?? "coo";
  const st = s.staff[role];
  if (!st) return null;
  const judgement = (st.attributes.Judgement + rating(st)) / 2;
  const noise = (20 - judgement) * 0.6;
  let best = -1, bestV = -Infinity, second = -Infinity;
  ev.choices.forEach((c, i) => {
    if (!available[i]) return;
    const v = valueOf(c, FOCUS[role]) + (hash(`${s.seed}:${ev.id}:${i}:${st.id}`) - 0.5) * 2 * noise;
    if (v > bestV) { second = bestV; bestV = v; best = i; } else if (v > second) second = v;
  });
  if (best < 0) return null;
  const gap = bestV - second;
  return {
    from: `${st.name}, ${ROLE_INFO[role].title}`,
    role,
    choiceIndex: best,
    confidence: gap > 6 ? "certain" : gap > 2 ? "fairly sure" : "unsure",
  };
}

export function contractLine(st: Staff) {
  return `Contract to ${formatDate(st.contractUntil)} · $${st.salary}k a year`;
}
