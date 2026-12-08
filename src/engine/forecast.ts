// Forecasts for the plan screens: what a set of dials would do, before the player commits.
// Compares "next month" (systems as they are now) with "settled" (systems drifted to where the plan holds them).
import { band } from "./effects";
import { coverage, crewsAvailable, crewsRequired, fatigueTarget, normalisePlan, possessionEfficiency } from "./plan";
import { budget, driftTargets, equilibrium, otp } from "./sim";
import type { GameState, OpsPlan } from "./types";

export interface Forecast {
  otp: number;
  otpSettled: number;
  net: number;
  coverage: number;
  crewsAvailable: number;
  crewsRequired: number;
  fatigue: number;
  possessionEfficiency: number;
  equilibrium: Record<"signalling" | "track" | "fleet" | "crew", { value: number; band: string }>;
  targets: { safety: number; trust: number; morale: number };
}

function withPlan(s: GameState, plan: OpsPlan): GameState {
  return { ...s, plan, workforce: { ...s.workforce } };
}

export function forecast(s: GameState, draft: Partial<OpsPlan> = {}): Forecast {
  const plan = normalisePlan(draft, s.plan);
  const now = withPlan(s, plan);
  now.workforce.fatigue = fatigueTarget(now);
  const eq = equilibrium(now);
  const settled = { ...now, systems: { ...now.systems, ...eq } };
  const t = driftTargets(now);
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    otp: otp(now),
    otpSettled: otp(settled),
    net: budget(now).net,
    coverage: r(coverage(now) * 100),
    crewsAvailable: crewsAvailable(now),
    crewsRequired: crewsRequired(now),
    fatigue: r(now.workforce.fatigue),
    possessionEfficiency: Math.round(possessionEfficiency(plan) * 100),
    equilibrium: Object.fromEntries(
      (["signalling", "track", "fleet", "crew"] as const).map((k) => [k, { value: r(eq[k]), band: band(eq[k]) }]),
    ) as Forecast["equilibrium"],
    targets: { safety: r(t.safety), trust: r(t.trust), morale: r(t.morale) },
  };
}
