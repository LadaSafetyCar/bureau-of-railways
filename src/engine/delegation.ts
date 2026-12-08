// Delegation: each executive runs a remit under standing orders you set, like an assistant
// manager in Football Manager. Routine events are handled by them and reported in your inbox;
// how well depends on their ability. Key historic moments always come to you.
import { INCIDENT_EVENTS, POOL_EVENTS } from "../content/events/pool";
import { applyChoice } from "./choices";
import { clamp, round1, type AppliedDeltas } from "./effects";
import { hash, mail, rating, ROLE_INFO, senderFor, valueOf } from "./staff";
import type { Choice, Delegation, EventCategory, GameEvent, GameState, Remit, Role, Stance } from "./types";

export const REMITS: Remit[] = ["operations", "safety", "industrial", "media", "politics", "finance"];

export const REMIT_INFO: Record<Remit, { label: string; role: Role; covers: string }> = {
  operations: { label: "Operational incidents", role: "coo", covers: "Signal failures, breakdowns, heatwaves, wires down" },
  safety: { label: "Safety reports", role: "safety", covers: "Whistleblowers, safety committees" },
  industrial: { label: "Staff and industrial matters", role: "ir", covers: "Assaults on staff, overtime, workplace disputes" },
  media: { label: "Media", role: "comms", covers: "Tabloid campaigns, graffiti, bad press" },
  politics: { label: "Political requests", role: "comms", covers: "Photo opportunities, marginal seats, funding offers" },
  finance: { label: "Finance", role: "cfo", covers: "Treasury letters, fare evasion, consultants" },
};

export const STANCES: Record<Stance, { label: string; blurb: string; focus: Record<string, number> }> = {
  safety: { label: "Safety first", blurb: "Accept cost and disruption to remove risk.", focus: { safety: 1.6, culture: 1.2, track: 0.6, signalling: 0.6, fleet: 0.6, trust: 0.3, cash: 0.02 } },
  service: { label: "Keep trains moving", blurb: "Passengers and reliability before everything else.", focus: { trust: 1.4, crew: 0.8, fleet: 0.6, track: 0.4, morale: 0.4, cash: 0.03 } },
  cost: { label: "Protect the budget", blurb: "The cheapest sound option, every time.", focus: { cash: 0.35, govt: 0.6, trust: 0.2 } },
  reputation: { label: "Protect our standing", blurb: "Look after the public and Macquarie Street.", focus: { trust: 1.1, govt: 1.2, cash: 0.03 } },
  workforce: { label: "Look after our people", blurb: "Morale and crews first.", focus: { morale: 1.5, crew: 1, culture: 0.4, trust: 0.2, cash: 0.03 } },
};

export const DEFAULT_DELEGATION: Record<Remit, Delegation> = {
  operations: { personal: false, stance: "service" },
  safety: { personal: false, stance: "safety" },
  industrial: { personal: false, stance: "workforce" },
  media: { personal: false, stance: "reputation" },
  politics: { personal: false, stance: "reputation" },
  finance: { personal: false, stance: "cost" },
};

const CATEGORY_REMIT: Record<EventCategory, Remit> = {
  crisis: "operations", operations: "operations", safety: "safety", industrial: "industrial",
  media: "media", politics: "politics", finance: "finance", tender: "finance", history: "politics",
};

const DELEGABLE = new Set([...POOL_EVENTS.map((e) => e.id), ...INCIDENT_EVENTS.filter((e) => e.incident === "minor").map((e) => e.id)]);

export function remitFor(ev: GameEvent): Remit {
  return CATEGORY_REMIT[ev.category];
}

/** Routine events only. Serious incidents, history and the consequences of your own decisions come to you. */
export function canDelegate(ev: GameEvent): boolean {
  return DELEGABLE.has(ev.id);
}

/** Would this event be handled by an executive right now? Needs a delegate in post. */
export function isDelegated(s: GameState, ev: GameEvent): boolean {
  if (!canDelegate(ev)) return false;
  const d = s.delegation[remitFor(ev)];
  return !d.personal && !!s.staff[REMIT_INFO[remitFor(ev)].role];
}

/** 0.6 to 1.25: how well the executive carries out the decision. */
export function delegateQuality(s: GameState, role: Role): number {
  const st = s.staff[role];
  if (!st) return 0.6;
  return round1(clamp(0.75 + 0.5 * (rating(st) / 20), 0.6, 1.25) * 100) / 100;
}

/** The option an executive picks under a stance. Better Judgement means less noise. */
export function delegateChoice(s: GameState, ev: GameEvent, stance: Stance, role: Role): number {
  const st = s.staff[role];
  const judgement = st ? (st.attributes.Judgement + rating(st)) / 2 : 5;
  const noise = (20 - judgement) * 0.5;
  let best = -1, bestV = -Infinity;
  ev.choices.forEach((c: Choice, i) => {
    if (c.available && !c.available(s)) return;
    const v = valueOf(c, STANCES[stance].focus) + (hash(`${s.seed}:${ev.id}:${i}:${st?.id ?? "none"}:${s.date.year}`) - 0.5) * 2 * noise;
    if (v > bestV) { bestV = v; best = i; }
  });
  return Math.max(0, best);
}

const LABELS: Record<string, string> = {
  safety: "Safety", trust: "Trust", morale: "Morale", govt: "Govt", cash: "Cash", signalling: "Signalling",
  track: "Track", fleet: "Fleet", crew: "Crews", culture: "Safety culture",
};

export function describeDeltas(a: AppliedDeltas): string {
  const parts = Object.entries(a)
    .filter(([, v]) => typeof v === "number" && Math.abs(v) >= 0.5)
    .map(([k, v]) => {
      const sign = v! > 0 ? "+" : "-";
      return `${LABELS[k] ?? k} ${sign}${k === "cash" ? `$${Math.abs(Math.round(v!))}M` : Math.abs(Math.round(v!))}`;
    });
  return parts.length ? parts.join(", ") : "no measurable change";
}

/** An executive deals with the event and reports back. */
export function delegate(s: GameState, ev: GameEvent) {
  const remit = remitFor(ev);
  const { role } = REMIT_INFO[remit];
  const stance = s.delegation[remit].stance;
  const i = delegateChoice(s, ev, stance, role);
  const choice = ev.choices[i];
  const q = delegateQuality(s, role);
  const applied = applyChoice(s, ev, choice, q);
  s.flags.delegated = Number(s.flags.delegated ?? 0) + 1;
  const body = typeof ev.body === "function" ? ev.body(s) : ev.body;
  const how = q >= 1.05 ? "It was handled well." : q <= 0.85 ? "Frankly, it could have been handled better." : "";
  mail(s, senderFor(s, role), `Handled: ${ev.title}`,
    `${body}\n\nUnder your standing orders (${STANCES[stance].label.toLowerCase()}), I decided: ${choice.label}.` +
    `${choice.outcome ? ` ${choice.outcome}` : ""} ${how}\n\nResult: ${describeDeltas(applied)}.` +
    `\n\nYou can change my standing orders, or take ${REMIT_INFO[remit].label.toLowerCase()} back yourself, on the Staff screen.`,
    "neutral");
  s.news.unshift({ date: { ...s.date }, text: `${ev.title}: ${ROLE_INFO[role].short} ${choice.label.charAt(0).toLowerCase()}${choice.label.slice(1)}.`, tone: "neutral" });
}
