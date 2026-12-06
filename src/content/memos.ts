// Briefing notes that arrive on a date. They used to be A/B/C decision cards; now they point the
// player at the dials (timetable, workforce, maintenance) where the decision actually lives.
import { d } from "../engine/dates";
import { coverage, crewsRequired } from "../engine/plan";
import type { GameDate, GameState, Mode, Role } from "../engine/types";

export interface Memo {
  date: GameDate;
  role: Role;
  subject: string;
  body: string | ((s: GameState) => string);
  tone?: "good" | "bad" | "neutral";
  modes?: Mode[];
}

export const MEMOS: Memo[] = [
  {
    date: d(2003, 2),
    role: "coo",
    subject: "How the railway is run from here",
    body:
      "Welcome. A few notes on where the levers are.\n\n" +
      "Operations: the timetable (how many trains, how much recovery time) and the maintenance plan (budgets and weekend closures).\n" +
      "Workforce: trainee intake, overtime cap and training days, and the bargaining table when pay talks open.\n" +
      "Finances: the safety programme, customer service and fares.\n" +
      "Staff: who handles routine incidents, media and politics for you, and under what standing orders.\n\n" +
      "Each screen shows a forecast before you commit. Routine incidents will be dealt with by the team and reported here; the big calls stay with you.",
  },
  {
    date: d(2003, 7),
    role: "coo",
    subject: "We don't have enough drivers",
    tone: "bad",
    body: (s) =>
      `Forty services cancelled this week. The timetable needs about ${crewsRequired(s).toLocaleString()} crews and we have ` +
      `${s.workforce.crews.toLocaleString()} qualified, so rosters only work on constant overtime (fatigue is ${Math.round(s.workforce.fatigue)}). ` +
      `Roster coverage is ${Math.round(coverage(s) * 100)}%.\n\n` +
      "Options as I see them, all on the Workforce and Operations screens: raise the trainee intake (they take a year to qualify), " +
      "lift the overtime cap to bridge the gap (expensive, and the union is already warning about fatigue), or trim peak services to match the crews we have.",
  },
  {
    date: d(2005, 6),
    role: "coo",
    subject: "Planners' proposal: a timetable that works",
    body: (s) =>
      `The planners want to rewrite the timetable for September. Their honest version runs slightly fewer peak trains ` +
      `(about 95%) with much more recovery time (5-6%), so one late train no longer ruins a line. ` +
      `We're on ${s.plan.serviceLevel}% services and ${s.plan.recovery}% recovery today.\n\n` +
      "Commuters will complain about slower trips at first. The Operations screen will show you what it does to on-time running before you commit.",
  },
];
