import type { GameEvent } from "../../engine/types";
import { HISTORY_EVENTS } from "./history";
import { FOLLOW_UP_EVENTS, INCIDENT_EVENTS, POOL_EVENTS } from "./pool";

const atp = HISTORY_EVENTS.find((e) => e.id === "atp_tender")!;

/** Re-run of the train protection tender if the player deferred it. */
const ATP_AGAIN: GameEvent = {
  ...atp,
  id: "atp_tender_again",
  date: undefined,
  manual: true,
  title: "Tender: Train Protection (again)",
  body: "You deferred train protection a year ago. The regulator has asked, in writing, when Sydney will have it. The bids are still open.",
  choices: atp.choices.filter((c) => !c.followUp),
};

export const ALL_EVENTS: GameEvent[] = [
  ...HISTORY_EVENTS,
  ATP_AGAIN,
  ...FOLLOW_UP_EVENTS,
  ...POOL_EVENTS,
  ...INCIDENT_EVENTS,
];
