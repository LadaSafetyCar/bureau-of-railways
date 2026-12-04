import { TRAITS } from "../content/traits";
import { staffFactor } from "./staff";
import type { AnyStat, Effects, GameState, HeadlineStat, SystemStat, Trait } from "./types";
import { HEADLINE_STATS, SYSTEM_STATS } from "./types";

export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
export const round1 = (v: number) => Math.round(v * 10) / 10;

export function ceoTraits(s: GameState): Trait[] {
  return [TRAITS[s.ceo.background], TRAITS[s.ceo.character]].filter(Boolean);
}

/**
 * Gains get harder as a headline stat climbs. At 28 a +10 lands as about +12;
 * at 80 it lands as about +4; at 90 about +2. This keeps "World Class" a long climb.
 */
export function headlineGainFactor(current: number): number {
  return clamp((100 - current) / 55, 0.12, 1.25);
}

export function systemGainFactor(current: number): number {
  return clamp((100 - current) / 40, 0.2, 1);
}

function gainMultiplier(s: GameState, stat: AnyStat, tags: string[]): number {
  let m = 1;
  for (const t of ceoTraits(s)) {
    m *= t.gainMultiplier?.[stat] ?? 1;
    for (const tag of tags) m *= t.tagBonus?.[tag] ?? 1;
  }
  return m;
}

export function costMultiplier(s: GameState, tags: string[]): number {
  let m = 1;
  for (const t of ceoTraits(s)) for (const tag of tags) m *= t.costMultiplier?.[tag] ?? 1;
  if (s.staff && (tags.includes("tender") || tags.includes("project"))) m *= 1 - 0.06 * staffFactor(s, "cfo");
  if (tags.includes("signalling") && s.research?.done.includes("etcs_integration")) m *= 0.85;
  return m;
}

function shockMultiplier(s: GameState, tags: string[]): number {
  let m = ceoTraits(s).reduce((x, t) => x * (t.shockMultiplier ?? 1), 1);
  if (!s.staff) return m;
  if (tags.includes("industrial")) m *= 1 - 0.25 * staffFactor(s, "ir");
  if (tags.includes("media") || tags.includes("crisis")) m *= 1 - 0.25 * staffFactor(s, "comms");
  return m;
}

export type AppliedDeltas = Partial<Record<AnyStat | "cash", number>>;

export interface ApplyOptions {
  tags?: string[];
  /** Skip trait and diminishing-return adjustments (used for CEO setup). */
  raw?: boolean;
}

/** Applies effects to the state in place and returns what actually changed. */
export function applyEffects(s: GameState, e: Effects, opts: ApplyOptions = {}): AppliedDeltas {
  const tags = opts.tags ?? [];
  const out: AppliedDeltas = {};

  for (const stat of HEADLINE_STATS) {
    const delta = e[stat];
    if (!delta) continue;
    const before = s.stats[stat];
    let real = delta;
    if (!opts.raw) {
      real = delta > 0
        ? delta * gainMultiplier(s, stat, tags) * headlineGainFactor(before)
        : delta * shockMultiplier(s, tags);
    }
    s.stats[stat] = round1(clamp(before + real));
    out[stat] = round1(s.stats[stat] - before);
  }

  for (const stat of SYSTEM_STATS) {
    const delta = e[stat];
    if (!delta) continue;
    const before = s.systems[stat];
    const real = !opts.raw && delta > 0
      ? delta * gainMultiplier(s, stat, tags) * systemGainFactor(before)
      : delta;
    s.systems[stat] = round1(clamp(before + real));
    out[stat] = round1(s.systems[stat] - before);
  }

  if (e.cash) {
    const real = e.cash < 0 && !opts.raw ? e.cash * costMultiplier(s, tags) : e.cash;
    s.cash = round1(s.cash + real);
    out.cash = round1(real);
  }

  if (e.railAttitude) s.government.railAttitude = clamp(s.government.railAttitude + e.railAttitude);
  if (e.flags) Object.assign(s.flags, e.flags);

  for (const add of e.addFleet ?? []) {
    const existing = s.fleet.find((f) => f.id === add.id);
    if (existing) existing.cars += add.cars;
    else s.fleet.push({ ...add });
  }
  for (const r of e.retireFleet ?? []) {
    const existing = s.fleet.find((f) => f.id === r.id);
    if (existing) existing.cars = Math.max(0, existing.cars - r.cars);
  }
  s.fleet = s.fleet.filter((f) => f.cars > 0);

  if (e.line && s.lines?.[e.line.id]) {
    const l = s.lines[e.line.id];
    l.track = round1(l.track + (e.line.track ?? 0));
    l.signalling = round1(l.signalling + (e.line.signalling ?? 0));
    l.services += e.line.services ?? 0;
    if (e.line.stations) s.flags[`stations_${e.line.id}`] = Number(s.flags[`stations_${e.line.id}`] ?? 0) + e.line.stations;
  }
  if (e.facility && s.facilities) s.facilities[e.facility] = Math.min(3, (s.facilities[e.facility] ?? 0) + 1);
  if (e.ministerMood && s.minister) s.minister.mood = round1(clamp(s.minister.mood + e.ministerMood));
  if (e.unionRelation && s.union) s.union.mood = round1(clamp(s.union.mood + e.unionRelation));
  if (e.news) s.news.unshift({ date: { ...s.date }, ...e.news });
  return out;
}

export function isHeadline(stat: string): stat is HeadlineStat {
  return (HEADLINE_STATS as string[]).includes(stat);
}

export function isSystem(stat: string): stat is SystemStat {
  return (SYSTEM_STATS as string[]).includes(stat);
}

/** How the hidden systems are shown to the player. */
export function band(v: number): "Critical" | "Poor" | "Fair" | "Good" | "Excellent" {
  if (v < 25) return "Critical";
  if (v < 45) return "Poor";
  if (v < 65) return "Fair";
  if (v < 82) return "Good";
  return "Excellent";
}
