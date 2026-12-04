// End-of-game (and interim) scoring, using the tiers from the design overview.
import { SYSTEM_STATS, type GameState } from "./types";
import { clamp } from "./effects";
import { otp } from "./sim";

export interface ScoreBreakdown {
  total: number;
  tier: Tier;
  parts: { label: string; value: number; weight: number }[];
  legacy: number;
}

export interface Tier {
  name: string;
  min: number;
  blurb: string;
}

export const TIERS: Tier[] = [
  { name: "World Class", min: 90, blurb: "Genuine international achievement. Other cities send delegations to study you." },
  { name: "Best in Australia", min: 75, blurb: "A trustworthy, well-run network." },
  { name: "Solid, Unremarkable", min: 60, blurb: "Functional. No lasting legacy." },
  { name: "Managed Decline", min: 40, blurb: "Problems inherited, problems remain." },
  { name: "Cautionary Tale", min: 0, blurb: "The network limps on, and your tenure is a case study in what not to do." },
];

export function tierFor(total: number): Tier {
  return TIERS.find((t) => total >= t.min) ?? TIERS[TIERS.length - 1];
}

export function score(s: GameState): ScoreBreakdown {
  // 93% on time (Sydney in the late 2010s, mid-table internationally) scores 65; 98% scores 90.
  const reliability = clamp((otp(s) - 80) * 5);
  const finance = s.cash >= 0 ? clamp(50 + s.cash / 10) : clamp(30 + s.cash / 10);
  const network = SYSTEM_STATS.reduce((n, k) => n + s.systems[k], 0) / SYSTEM_STATS.length;
  const parts = [
    { label: "Safety", value: s.stats.safety, weight: 0.28 },
    { label: "Public Trust", value: s.stats.trust, weight: 0.22 },
    { label: "Reliability (on-time running)", value: reliability, weight: 0.15 },
    { label: "Workforce Morale", value: s.stats.morale, weight: 0.12 },
    { label: "Government Confidence", value: s.stats.govt, weight: 0.11 },
    { label: "Finances", value: finance, weight: 0.06 },
    { label: "Network condition", value: network, weight: 0.06 },
  ];
  const legacy = Math.min(10, s.completedProjects.reduce((n, p) => n + p.legacy, 0));
  const base = parts.reduce((n, p) => n + p.value * p.weight, 0);
  const total = Math.round(clamp(base + legacy));
  return { total, tier: tierFor(total), parts: parts.map((p) => ({ ...p, value: Math.round(p.value) })), legacy };
}
