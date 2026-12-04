// Real historical anchors for Realist mode. Dates are the real ones; outcomes are not fixed.
import { d } from "../engine/dates";
import type { GameDate, Party } from "../engine/types";

/** The morning after the Waterfall derailment (31 January 2003). */
export const START: GameDate = d(2003, 2);
/** End of the first playable slice: the March 2007 state election. */
export const SLICE_END: GameDate = d(2007, 3);
/** The full campaign ends at New Year's Eve 2026. */
export const CAMPAIGN_END: GameDate = d(2026, 12);

export const GOVERNMENT_DEFAULTS: Record<Party, { railAttitude: number }> = {
  Labor: { railAttitude: 55 },
  Coalition: { railAttitude: 50 },
};

/**
 * NSW state elections, modelled as a two-party-preferred (2PP) vote. See
 * docs/research/nsw-elections-and-rail.md.
 *
 * labor2pp is the real result [approx]. laborMood is what is left of it once time in office
 * is taken out (see fatigue() in engine/politics.ts): mood = 2PP - 50 + Labor's fatigue, or
 * - the Coalition's fatigue when it governed. In alt history the mood carries over, but
 * fatigue is recomputed for whoever actually holds office.
 *
 * salience scales the rail effect: how much the railway mattered at that election [guess].
 */
export interface ElectionDef { date: GameDate; labor2pp: number; laborMood: number; salience: number }
export const ELECTIONS: ElectionDef[] = [
  { date: d(2003, 3), labor2pp: 56, laborMood: 9, salience: 0.3 },
  { date: d(2007, 3), labor2pp: 52, laborMood: 8, salience: 0.8 },
  { date: d(2011, 3), labor2pp: 36, laborMood: -5, salience: 0.6 },
  { date: d(2015, 3), labor2pp: 46, laborMood: -4, salience: 1.0 },
  { date: d(2019, 3), labor2pp: 48, laborMood: -5, salience: 0.8 },
  { date: d(2023, 3), labor2pp: 54, laborMood: -2, salience: 0.7 },
];

/** Labor took office in March 1995. */
export const LABOR_SINCE = 1995;

/**
 * What each party does differently in government [guess, based on 2003-2023 NSW history].
 * These change the player's options, not just the Minister's name.
 */
export interface PartyProfile {
  /** Shown on the election card. */
  platform: string[];
  /** Multiplier on Treasury's January capital grant. */
  grant: number;
  /** Shift in where the union's mood settles. */
  unionClimate: number;
  /** Minister mood change each month while fares rise above CPI. */
  fareRiseAnnoyance: number;
  /** Minister's reaction to a hard line with the union, and to concessions. */
  hardlineMinister: number;
  concedeMinister: number;
}
export const PARTY_PROFILES: Record<Party, PartyProfile> = {
  Labor: {
    platform: [
      "Friendly with the rail unions: their mood settles higher, and you can offer a joint safety charter.",
      "No privatisation: contracted-out maintenance is brought back in house.",
      "Fare rises above inflation annoy the Minister every month.",
    ],
    grant: 1, unionClimate: 5, fareRiseAnnoyance: -0.4, hardlineMinister: 1, concedeMinister: 0,
  },
  Coalition: {
    platform: [
      "Asset sales fund a capital grant 15% bigger.",
      "Confrontational with the unions: their mood settles lower, and the Minister likes a hard line.",
      "Open to contracting out: you can outsource track maintenance to save money.",
    ],
    grant: 1.15, unionClimate: -5, fareRiseAnnoyance: 0, hardlineMinister: 5, concedeMinister: -3,
  },
};
