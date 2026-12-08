// Applying a decision, whether the CEO made it or a delegated executive did.
import { addMonths } from "./dates";
import { applyEffects, costMultiplier, round1, type AppliedDeltas } from "./effects";
import { reactToChoice } from "./people";
import type { Choice, Effects, GameEvent, GameState, ProjectSpec } from "./types";

/** Starts a multi-month project; cost is adjusted by traits and staff. */
export function startProject(s: GameState, p: ProjectSpec, tags: string[] = []) {
  const total = p.totalCost * costMultiplier(s, [...(p.tags ?? []), ...tags, "project"]);
  s.projects.push({
    id: p.id,
    name: p.name,
    tags: p.tags ?? [],
    monthsTotal: p.months,
    monthsLeft: p.months,
    monthlyCost: round1(total / p.months),
    delayRisk: p.delayRisk ?? 0.05,
    delays: 0,
    startedOn: { ...s.date },
    onComplete: p.onComplete,
    legacy: p.legacy,
  });
  s.news.unshift({ date: { ...s.date }, text: `Project started: ${p.name} ($${Math.round(total)}M over ${p.months} months).`, tone: "neutral" });
}

const NUMERIC: (keyof Effects)[] = ["safety", "trust", "morale", "govt", "signalling", "track", "fleet", "crew", "culture", "railAttitude", "ministerMood", "unionRelation"];

/**
 * Scales an option's effects by how well it was carried out. Quality 1 is as written;
 * a strong executive (above 1) gets more of the upside and less of the downside.
 */
export function scaleEffects(e: Effects, quality: number): Effects {
  if (quality === 1) return e;
  const out: Effects = { ...e };
  for (const k of NUMERIC) {
    const v = e[k];
    if (typeof v !== "number") continue;
    (out as Record<string, number>)[k] = round1(v > 0 ? v * quality : v * (2 - quality));
  }
  return out;
}

/** Applies a chosen option: effects, stakeholder reactions, projects and follow-ups. */
export function applyChoice(s: GameState, ev: GameEvent, choice: Choice, quality = 1): AppliedDeltas {
  const tags = [...(choice.tags ?? []), ev.category];
  const applied = choice.effects ? applyEffects(s, scaleEffects(choice.effects, quality), { tags }) : {};
  reactToChoice(s, ev, choice);
  if (choice.project) startProject(s, choice.project, tags);
  if (choice.followUp) {
    s.followUps.push({ eventId: choice.followUp.eventId, date: addMonths(s.date, choice.followUp.inMonths) });
  }
  (s.fired[ev.id] ??= []).push({ ...s.date });
  return applied;
}
