// Plays many games with simple bot strategies and prints outcomes. Used for balance checks.
//   npm run sim            -> summary table
//   npm run sim -- verbose -> one game's month-by-month log
import { acknowledge, advance, choiceAvailable, choose, newGame } from "../src/engine/game";
import { formatDate } from "../src/engine/dates";
import { eventById } from "../src/engine/sim";
import { score } from "../src/engine/score";
import type { GameState } from "../src/engine/types";

type Strategy = (s: GameState, n: number, game: number) => number;

const strategies: Record<string, Strategy> = {
  first: () => 0,
  last: (_s, n) => n - 1,
  random: (s, n, g) => (s.date.year * 13 + s.date.month * 7 + g) % n,
};

export function play(seed: number, strat: Strategy, verbose = false, bg = "engineer", ch = "straight") {
  let s = newGame({ ceoName: "Bot", background: bg, character: ch, mode: "realist", seed });
  for (let guard = 0; guard < 500 && !s.over; guard++) {
    const top = s.queue[0];
    if (!top) { s = advance(s); continue; }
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
if (isMain && verbose) {
  const s = play(7, strategies.random, true);
  console.log(score(s), s.stats, s.systems, Math.round(s.cash));
} else if (isMain) {
  for (const [name, strat] of Object.entries(strategies)) {
    const results = Array.from({ length: 40 }, (_, i) => play(i + 1, strat));
    const avg = (f: (s: GameState) => number) => (results.reduce((n, s) => n + f(s), 0) / results.length).toFixed(1);
    const scores = results.map((s) => score(s).total);
    console.log(
      `${name.padEnd(7)} score avg ${avg((s) => score(s).total)} (min ${Math.min(...scores)}, max ${Math.max(...scores)}) | ` +
      `safety ${avg((s) => s.stats.safety)} trust ${avg((s) => s.stats.trust)} morale ${avg((s) => s.stats.morale)} ` +
      `govt ${avg((s) => s.stats.govt)} cash ${avg((s) => s.cash)} | events ${avg((s) => Object.keys(s.fired).length)}`,
    );
  }
}
