// HQ facilities and research: long-term investments the player starts at any time.
import { FACILITIES, FACILITY_BY_ID, RESEARCH, RESEARCH_BY_ID, type ResearchDef } from "../content/hq";
import { applyEffects, round1 } from "./effects";
import { chance } from "./rng";
import { mail, senderFor } from "./staff";
import type { FacilityId, GameState, ProjectSpec } from "./types";

export function initialFacilities(): Record<FacilityId, number> {
  return Object.fromEntries(FACILITIES.map((f) => [f.id, 0])) as Record<FacilityId, number>;
}

export const level = (s: GameState, id: FacilityId) => s.facilities?.[id] ?? 0;
export const researched = (s: GameState, id: string) => !!s.research?.done.includes(id);

export function facilitySpec(s: GameState, id: FacilityId): ProjectSpec | null {
  const f = FACILITY_BY_ID[id];
  const next = level(s, id);
  if (next >= 3) return null;
  return {
    id: `facility-${id}`,
    name: `${f.name} (level ${next + 1})`,
    tags: ["facility", "project"],
    months: f.months[next],
    totalCost: f.cost[next],
    delayRisk: 0.04,
    legacy: next === 2 ? 1 : 0,
    onComplete: { facility: id },
  };
}

export function facilityBlocked(s: GameState, id: FacilityId): string | null {
  if (level(s, id) >= 3) return "Fully built.";
  if (s.projects.some((p) => p.id === `facility-${id}`)) return "Construction under way.";
  return null;
}

/** Running costs of all facilities, $M a month. */
export function facilityUpkeep(s: GameState): number {
  // Bigger facilities cost disproportionately more to run: 1x, 3x, 6x the base upkeep.
  return round1(FACILITIES.reduce((n, f) => { const l = level(s, f.id); return n + (l * (l + 1) / 2) * f.upkeep; }, 0));
}

// ---------- Research ----------

export function researchBlocked(s: GameState, r: ResearchDef): string | null {
  if (researched(s, r.id)) return "Done.";
  if (s.research.current) return "The lab is busy with another project.";
  if (level(s, "lab") < r.lab) return `Needs Engineering Lab level ${r.lab}.`;
  const missing = (r.requires ?? []).filter((x) => !researched(s, x));
  if (missing.length) return `Needs: ${missing.map((m) => RESEARCH_BY_ID[m].name).join(", ")}.`;
  return null;
}

export function startResearch(s: GameState, id: string) {
  const r = RESEARCH_BY_ID[id];
  const blocked = researchBlocked(s, r);
  if (blocked) throw new Error(blocked);
  s.cash = round1(s.cash - r.cost);
  s.research.current = { id, monthsLeft: r.months };
  s.news.unshift({ date: { ...s.date }, text: `Research started: ${r.name}.`, tone: "neutral" });
}

/** Monthly: research progresses faster with a better lab and an innovative Chief Engineer. */
export function researchTick(s: GameState) {
  const cur = s.research.current;
  if (!cur) return;
  const innovation = s.staff.engineer?.attributes.Innovation ?? 5;
  const bonus = 0.15 * (level(s, "lab") - 1) + (innovation - 10) * 0.03;
  cur.monthsLeft -= 1;
  if (bonus > 0 && chance(s, bonus)) cur.monthsLeft -= 1;
  if (cur.monthsLeft > 0) return;
  const r = RESEARCH_BY_ID[cur.id];
  s.research.done.push(cur.id);
  s.research.current = undefined;
  const oneOff: Record<string, Parameters<typeof applyEffects>[1]> = {
    vigilance2: { safety: 3, culture: 3 },
    bess: { track: 3 },
    hybrid: { trust: 4, fleet: 4 },
    export: { govt: 4 },
  };
  if (oneOff[r.id]) applyEffects(s, oneOff[r.id], { tags: ["research"] });
  if (r.id === "hybrid") s.completedProjects.push({ id: "hybrid", name: r.name, date: { ...s.date }, legacy: 2 });
  mail(s, senderFor(s, "engineer"), `Research complete: ${r.name}`, `${r.blurb} Result: ${r.effect}.`, "good");
  s.news.unshift({ date: { ...s.date }, text: `Research complete: ${r.name}.`, tone: "good" });
}

/** Permanent monthly money effects of research, $M (positive is income or savings). */
export function researchMoney(s: GameState): number {
  return (researched(s, "regen") ? 1.5 : 0) + (researched(s, "bess") ? 2 : 0) + (researched(s, "export") ? 3 : 0);
}

export { RESEARCH };
