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
 * NSW state elections. incumbentChance is the historical baseline that the sitting
 * government is returned; rail performance nudges it up or down (railWeight scales that
 * nudge: in March 2003 the campaign was all but over before Waterfall registered).
 */
export const ELECTIONS: { date: GameDate; incumbentChance: number; railWeight?: number }[] = [
  { date: d(2003, 3), incumbentChance: 0.97, railWeight: 0.3 },
  { date: d(2007, 3), incumbentChance: 0.8 },
  { date: d(2011, 3), incumbentChance: 0.08 },
  { date: d(2015, 3), incumbentChance: 0.85 },
  { date: d(2019, 3), incumbentChance: 0.72 },
  { date: d(2023, 3), incumbentChance: 0.3 },
];
