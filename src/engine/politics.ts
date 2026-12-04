// State elections as a two-party-preferred vote: general mood, time in office and a capped
// rail effect. Based on docs/research/nsw-elections-and-rail.md.
import { ELECTIONS, GOVERNMENT_DEFAULTS, PARTY_PROFILES, type ElectionDef } from "../content/history";
import { applyEffects, clamp, round1 } from "./effects";
import { monthIndex } from "./dates";
import { chance } from "./rng";
import { mail, senderFor } from "./staff";
import { adjustMinister, adjustUnion, newMinister } from "./people";
import type { GameState, Party } from "./types";

/** 2PP points a government loses for time in office: nothing for four years, then 0.75 a year. */
export function fatigue(years: number): number {
  return round1(Math.max(0, years - 4) * 0.75);
}

export function yearsInOffice(s: GameState): number {
  return s.date.year - s.government.since + (s.date.month - 3) / 12;
}

/** How steep the win curve is: each 2PP point away from 50 is worth this much in log-odds. */
const STEEPNESS = 1 / 1.2;
export function winChance(share: number): number {
  return 1 / (1 + Math.exp(-(share - 50) * STEEPNESS));
}

/** Rail shocks that fade over 18 months: accidents, strikes, openings. */
export function recordRailShock(s: GameState, swing: number, text: string) {
  s.railShocks ??= [];
  s.railShocks.unshift({ date: { ...s.date }, swing, text });
  if (s.railShocks.length > 20) s.railShocks.length = 20;
}

/** The railway's effect on the incumbent's 2PP, before salience. */
export function railPerformance(s: GameState): { performance: number; shocks: number } {
  const recent = s.history.slice(-12);
  let w = 0, trust = 0, otp = 0, govt = 0;
  recent.forEach((h, i) => {
    const weight = i >= recent.length - 6 ? 2 : 1; // the last six months count double
    w += weight; trust += h.trust * weight; otp += h.otp * weight; govt += h.govt * weight;
  });
  const avg = (x: number) => (w ? x / w : 0);
  const performance = w ? (avg(trust) - 50) * 0.06 + (avg(otp) - 88) * 0.05 + (avg(govt) - 50) * 0.03 : 0;
  const now = monthIndex(s.date);
  const shocks = (s.railShocks ?? []).reduce((n, e) => n + e.swing * Math.max(0, 1 - (now - monthIndex(e.date)) / 18), 0);
  return { performance, shocks };
}

export interface ElectionForecast {
  incumbent: Party;
  share: number;
  chance: number;
  parts: { label: string; value: number }[];
}

export function forecast(s: GameState, el: ElectionDef): ElectionForecast {
  const incumbent = s.government.party;
  const sign = incumbent === "Labor" ? 1 : -1;
  const mood = el.laborMood * sign;
  const tired = -fatigue(yearsInOffice(s));
  const { performance, shocks } = railPerformance(s);
  const rail = clamp(el.salience * (performance + shocks), -3, 3);
  const share = round1(50 + mood + tired + rail);
  return {
    incumbent, share, chance: winChance(share),
    parts: [
      { label: "General mood", value: round1(mood) },
      { label: "Time in office", value: round1(tired) },
      { label: "Your railway", value: round1(rail) },
    ],
  };
}

export function nextElection(s: GameState): ElectionDef | undefined {
  return ELECTIONS.find((e) => monthIndex(e.date) >= monthIndex(s.date));
}

export function runElection(s: GameState, el: ElectionDef) {
  const year = el.date.year;
  const f = forecast(s, el);
  const keeps = chance(s, f.chance);
  const winner: Party = keeps ? f.incumbent : f.incumbent === "Labor" ? "Coalition" : "Labor";
  if (keeps) {
    applyEffects(s, { govt: 3, news: { text: `${winner} returned at the ${year} state election (${f.share}% of the two-party vote).`, tone: "neutral" } });
  } else {
    const briefed = s.flags.briefedOpposition === year;
    s.government = { party: winner, railAttitude: GOVERNMENT_DEFAULTS[winner].railAttitude, since: year };
    s.stats.govt = round1((s.stats.govt + 50) / 2 - 5);
    applyEffects(s, { news: { text: `Change of government: ${winner} wins the ${year} state election.`, tone: "neutral" } });
    s.minister = newMinister(s);
    if (briefed) {
      s.minister.mood = 62;
      s.minister.memory.unshift({ date: { ...s.date }, text: "You briefed them in opposition", good: true });
    }
    mail(s, senderFor(s, "comms"), "A new Minister",
      `${winner} has won government. ${briefed ? "Your briefings in opposition paid off: the new Minister already knows and likes you." : "The incoming Transport Minister owes us nothing."} ` +
      `Their platform: ${PARTY_PROFILES[winner].platform.join(" ")}`);
    if (winner === "Labor" && s.flags.outsourced) {
      s.flags.outsourced = false;
      applyEffects(s, { cash: -20, morale: 3 }, { tags: ["industrial"] });
      adjustUnion(s, 8, "The new government brought maintenance back in house");
      mail(s, senderFor(s, "engineer"), "Maintenance back in house",
        "The new government has cancelled the track maintenance contract. Unwinding it costs $20M, and the crews are glad to be back.");
    }
  }
  s.queue.push({ kind: "election", year, winner, changed: !keeps, share: f.share, parts: f.parts });
}

// ---------- Party-specific options ----------

/** Monthly: party policy effects that run in the background. */
export function politicsTick(s: GameState) {
  const p = PARTY_PROFILES[s.government.party];
  if (s.policies.fares === "above" && p.fareRiseAnnoyance) adjustMinister(s, p.fareRiseAnnoyance);
}

export function unionClimate(s: GameState): number {
  return PARTY_PROFILES[s.government.party].unionClimate;
}

export function grantMultiplier(s: GameState): number {
  return PARTY_PROFILES[s.government.party].grant;
}
