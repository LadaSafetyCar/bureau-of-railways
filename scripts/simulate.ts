// Plays many games with simple bot strategies and prints outcomes. Used for balance checks.
//   npm run sim            -> summary table
//   npm run sim -- verbose -> one game's month-by-month log
import {
  orderFleet, saveDesign,
  acknowledge, advance, answerPressConference, beginResearch, buildFacility, choiceAvailable, choose, decideContract,
  findCandidates, hireCandidate, newGame, setPolicies, startLineWork,
} from "../src/engine/game";
import { FACILITIES, RESEARCH } from "../src/content/hq";
import { LINES } from "../src/content/lines";
import { facilityBlocked, researchBlocked } from "../src/engine/hq";
import { lineMetrics, lineWorkBlocked } from "../src/engine/lines";
import { rating, ROLES } from "../src/engine/staff";
import { CAMPAIGN_END } from "../src/content/history";
import { addMonths, monthIndex } from "../src/engine/dates";
import { formatDate } from "../src/engine/dates";
import { eventById, oldFleetShare } from "../src/engine/sim";
import { rateDesign, suggestDesign } from "../src/engine/trains";
import { score } from "../src/engine/score";
import type { GameState } from "../src/engine/types";

type Strategy = (s: GameState, n: number, game: number) => number;

const strategies: Record<string, Strategy> = {
  first: () => 0,
  last: (_s, n) => n - 1,
  random: (s, n, g) => (s.date.year * 13 + s.date.month * 7 + g) % n,
};

export interface PlayOptions { full?: boolean; managePolicies?: boolean }

/** Best-play bot investments: HQ, research and the worst line, when the cash allows. */
// For ablation runs: SIM_SKIP=hq,research,lines turns parts of the best bot's investing off.
const SKIP = (typeof process !== "undefined" ? process.env.SIM_SKIP ?? "" : "").split(",");

function invest(s: GameState): GameState {
  const committed = s.projects.reduce((n, p) => n + p.monthlyCost * p.monthsLeft, 0);
  let spare = s.cash - committed * 0.5 - 120;
  const order = ["lab", "control", "depots", "academy", "college", "info"] as const;
  for (const id of SKIP.includes("hq") ? [] : order) {
    if (spare < 60) break;
    if (!facilityBlocked(s, id) && FACILITIES.find((f) => f.id === id)) {
      s = buildFacility(s, id);
      spare -= 80;
    }
  }
  const r = SKIP.includes("research") ? undefined : RESEARCH.find((x) => !researchBlocked(s, x));
  if (r && spare > r.cost) { s = beginResearch(s, r.id); spare -= r.cost; }
  // Replace the oldest trains with the best design the lab allows.
  if (!SKIP.includes("designer") && spare > 450 && oldFleetShare(s) > 0.1 && !s.projects.some((p) => p.id.startsWith("order-"))) {
    const d = suggestDesign(s);
    const oldest = [...s.fleet].sort((a, b) => a.builtYear - b.builtYear)[0];
    s = saveDesign(s, d);
    s = orderFleet(s, d.id, 160, oldest.id);
    spare -= rateDesign(d).costPerCar * 160;
  }
  if (spare > 60 && !SKIP.includes("lines")) {
    const worst = [...LINES].sort((a, b) => lineMetrics(s, a.id).otp - lineMetrics(s, b.id).otp)[0];
    for (const w of ["resignal", "renewal", "services", "stations"] as const) {
      if (!lineWorkBlocked(s, worst.id, w)) { s = startLineWork(s, worst.id, w); break; }
    }
  }
  return s;
}

/** Best-play bot policies: spend on maintenance and crews when the cash allows. */
function manage(s: GameState): GameState {
  s = invest(s);
  const rich = s.cash > 150, poor = s.cash < 40;
  return setPolicies(s, {
    maintenance: rich ? "intensive" : poor ? "lean" : "standard",
    recruitment: rich || s.systems.crew < 50 ? "expand" : poor ? "freeze" : "steady",
    fares: "cpi",
  });
}

/** Bots fill any vacancy with the best of three candidates. */
function fillVacancies(s: GameState): GameState {
  for (const r of ROLES) {
    if (s.staff[r]) continue;
    s = findCandidates(s, r);
    const best = [...(s.candidates[r] ?? [])].sort((a, b) => rating(b) - rating(a))[0];
    if (best) s = hireCandidate(s, r, best.id);
  }
  return s;
}

/** Plays a few months ahead with simple choices, to judge a decision. */
function rollout(s: GameState, months: number): GameState {
  const until = monthIndex(addMonths(s.date, months));
  for (let guard = 0; guard < 200 && !s.over && monthIndex(s.date) < until; guard++) {
    const top = s.queue[0];
    if (!top) { s = advance(s, 1); continue; }
    if (top.kind === "event") {
      const ev = eventById(top.eventId);
      const i = ev.choices.findIndex((c) => choiceAvailable(s, c));
      s = choose(s, i).state;
    } else if (top.kind === "ending" || top.kind === "sacked") break;
    else if (top.kind === "contract") s = decideContract(s, true);
    else if (top.kind === "press") s = answerPressConference(s, ["honest", "honest", "honest"]).state;
    else s = acknowledge(s);
  }
  return s;
}

/** Greedy look-ahead: picks the option with the best score 24 months later. */
export const lookahead: Strategy = (s, _n) => {
  const ev = eventById((s.queue[0] as { eventId: string }).eventId);
  const avail = ev.choices.map((c, i) => [c, i] as const).filter(([c]) => choiceAvailable(s, c));
  let best = 0, bestScore = -1;
  avail.forEach(([, i], k) => {
    const sc = score(rollout(choose(s, i).state, 24)).total + score(choose(s, i).state).total * 0.01;
    if (sc > bestScore) { bestScore = sc; best = k; }
  });
  return best;
};

export function play(seed: number, strat: Strategy, verbose = false, bg = "engineer", ch = "straight", opts: PlayOptions = {}) {
  let s = newGame({ ceoName: "Bot", background: bg, character: ch, mode: "realist", seed, endDate: opts.full ? CAMPAIGN_END : undefined });
  for (let guard = 0; guard < 3000 && !s.over; guard++) {
    const top = s.queue[0];
    if (!top) { s = fillVacancies(s); if (opts.managePolicies) s = manage(s); s = advance(s); continue; }
    if (top.kind === "contract") { s = decideContract(s, true); continue; }
    if (top.kind === "press") { s = answerPressConference(s, ["honest", "honest", "honest"]).state; continue; }
    if (top.kind === "event") {
      const ev = eventById(top.eventId);
      const avail = ev.choices.map((c, i) => [c, i] as const).filter(([c]) => choiceAvailable(s, c));
      const pick = avail[strat(s, avail.length, seed) % avail.length][1];
      if (verbose) console.log(`${formatDate(s.date)}  ${ev.title} -> ${ev.choices[pick].label}`);
      s = choose(s, pick).state;
    } else {
      if (verbose) console.log(`${formatDate(s.date)}  [${top.kind}] cash ${Math.round(s.cash)} ${JSON.stringify(s.stats)}`);
      s = acknowledge(s);
    }
  }
  return s;
}

const isMain = process.argv[1]?.includes("simulate");
const verbose = process.argv.includes("verbose");
const full = process.argv.includes("full");
if (isMain && verbose) {
  const s = play(7, strategies.random, true);
  console.log(score(s), s.stats, s.systems, Math.round(s.cash));
} else if (isMain) {
  const all: [string, Strategy, boolean][] = [
    ...Object.entries(strategies).map(([n, st]) => [n, st, false] as [string, Strategy, boolean]),
    ["best", lookahead, true],
  ];
  const only = process.argv.find((a) => a.startsWith("only="))?.slice(5);
  for (const [name, strat, managed] of all.filter(([n]) => !only || n === only)) {
    const n = name === "best" ? 12 : 40;
    const results = Array.from({ length: n }, (_, i) => play(i + 1, strat, false, "engineer", "straight", { full, managePolicies: managed }));
    const avg = (f: (s: GameState) => number) => (results.reduce((n, s) => n + f(s), 0) / results.length).toFixed(1);
    const scores = results.map((s) => score(s).total);
    console.log(
      `${name.padEnd(7)} score avg ${avg((s) => score(s).total)} (min ${Math.min(...scores)}, max ${Math.max(...scores)}) | ` +
      `safety ${avg((s) => s.stats.safety)} trust ${avg((s) => s.stats.trust)} morale ${avg((s) => s.stats.morale)} ` +
      `govt ${avg((s) => s.stats.govt)} cash ${avg((s) => s.cash)} | events ${avg((s) => Object.keys(s.fired).length)} | sacked ${results.filter((s) => s.sackedReason).length}/${n}`,
    );
  }
}
