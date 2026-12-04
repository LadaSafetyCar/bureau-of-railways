// The RailCorp Board: sets objectives every January, reviews them a year later,
// and can sack you, like the board in Football Manager.
import { clamp, round1 } from "./effects";
import { otp } from "./sim";
import { mail } from "./staff";
import type { BoardObjective, GameState } from "./types";

const LABEL: Record<BoardObjective["metric"], string> = {
  otp: "On-time running", safety: "Safety", trust: "Public Trust", morale: "Workforce Morale", govt: "Government Confidence", cash: "Cash reserve",
};

export function metricValue(s: GameState, m: BoardObjective["metric"]): number {
  if (m === "otp") return otp(s);
  if (m === "cash") return s.cash;
  return s.stats[m];
}

export function objectiveText(o: BoardObjective): string {
  if (o.metric === "cash") return `Keep the cash reserve above $${o.target}M`;
  return `Get ${LABEL[o.metric]} to ${o.target}${o.metric === "otp" ? "%" : ""} or better`;
}

/** Three objectives a little above where you are now: the two weakest areas, plus no deficit. */
export function setObjectives(s: GameState) {
  const pool: BoardObjective[] = [
    { id: "otp", metric: "otp", target: Math.min(97, Math.round(otp(s) + 3)), text: "" },
    { id: "safety", metric: "safety", target: Math.min(95, Math.round(s.stats.safety + 6)), text: "" },
    { id: "trust", metric: "trust", target: Math.min(95, Math.round(s.stats.trust + 5)), text: "" },
    { id: "morale", metric: "morale", target: Math.min(90, Math.round(s.stats.morale + 5)), text: "" },
    { id: "govt", metric: "govt", target: Math.min(90, Math.round(s.stats.govt + 4)), text: "" },
  ];
  // On-time running is compared on a 0-100 scale offset, since it sits higher than the stats.
  const weakness = (o: BoardObjective) => metricValue(s, o.metric) - (o.metric === "otp" ? 30 : 0);
  const ranked = [...pool].sort((a, b) => weakness(a) - weakness(b));
  const objectives = [...ranked.slice(0, 2), { id: "cash", metric: "cash" as const, target: 0, text: "" }];
  for (const o of objectives) o.text = objectiveText(o);
  s.board.objectives = objectives;
}

/** January: score last year's objectives, move confidence, maybe sack the CEO. */
export function reviewObjectives(s: GameState) {
  const reviewed = s.board.objectives.map((o) => ({
    ...o,
    result: (metricValue(s, o.metric) >= o.target ? "met" : "failed") as "met" | "failed",
  }));
  for (const o of reviewed) s.board.confidence += o.result === "met" ? 9 : -11;
  s.board.confidence = round1(clamp(s.board.confidence));
  s.board.lastReview = reviewed;
  setObjectives(s);
  s.queue.push({ kind: "board", year: s.date.year });
  if (s.board.confidence < 12) {
    s.sackedReason = "The Board has lost confidence in your leadership after repeatedly missing its objectives.";
    s.queue.push({ kind: "sacked" });
  }
}

/** Monthly: confidence drifts with the Minister's mood, trust and safety. */
export function boardDrift(s: GameState) {
  const target = 0.5 * s.stats.govt + 0.3 * s.stats.trust + 0.2 * s.stats.safety;
  s.board.confidence = round1(clamp(s.board.confidence + (target - s.board.confidence) * 0.03));
  if (s.board.confidence < 25 && !s.flags.boardWarned) {
    s.flags.boardWarned = true;
    mail(s, "Chair of the RailCorp Board", "A frank conversation",
      "The Board's patience is wearing thin. Unless results improve, we will have to consider whether you are the right person to lead RailCorp.", "bad");
  }
  if (s.board.confidence >= 35) s.flags.boardWarned = false;
  if (s.cash < -150 && !s.queue.some((q) => q.kind === "sacked")) {
    s.sackedReason = "Treasury has stepped in after RailCorp ran up an unsustainable deficit. The Minister has asked for your resignation.";
    s.queue.push({ kind: "sacked" });
  }
}
