// Events that can turn up at any time when their conditions hold, plus follow-ups and random incidents.
import { d } from "../../engine/dates";
import type { GameEvent } from "../../engine/types";

const ANY = { from: d(2003, 3), to: d(2026, 12) };
const isSummer = (m: number) => m === 12 || m === 1 || m === 2;

export const FOLLOW_UP_EVENTS: GameEvent[] = [
  {
    id: "strike",
    manual: true,
    title: "Rolling Stoppages",
    category: "industrial",
    body:
      "The unions have walked. Four-hour stoppages roll across the network, one line at a time, and the Premier wants " +
      "it over before the weekend.",
    choices: [
      {
        label: "Concede most of the claim",
        tags: ["negotiation"],
        effects: { morale: 6, govt: -5, trust: 2, flags: { wageDeal: 1.5 } },
      },
      {
        label: "Take it to the Industrial Relations Commission",
        effects: { trust: -6, morale: -4, govt: 3, cash: -6 },
      },
      {
        label: "Meet the union leadership privately and find a middle path",
        tags: ["negotiation"],
        available: (s) => s.ceo.background === "unionist" || s.ceo.character === "dealmaker",
        lockedReason: "Needs a Former Union Organiser or a Dealmaker.",
        effects: { morale: 5, govt: 1, flags: { wageDeal: 0.8 } },
      },
    ],
  },
  {
    id: "tcard_again",
    manual: true,
    title: "Smartcard: Still Not Working",
    category: "finance",
    body: "A year and $15 million later, the smartcard trial has failed again. The consortium wants another extension.",
    choices: [
      { label: "Terminate now", effects: { govt: -3, trust: -2 } },
      {
        label: "Switch to a proven overseas system",
        tags: ["import"],
        project: {
          id: "smartcard", name: "Smartcard ticketing", tags: ["import"], months: 36, totalCost: 210, delayRisk: 0.08, legacy: 2,
          onComplete: { trust: 6, flags: { smartcard: true } },
        },
      },
    ],
  },
  {
    id: "cover_up_leak",
    manual: true,
    title: "Leaked: The Buried Report",
    category: "media",
    body: "The fatigue report you handled quietly is on the front page, with the whistleblower's name redacted and your signature visible.",
    choices: [
      { label: "Apologise and publish the full report", tags: ["transparency"], effects: { trust: -4, govt: -3, culture: 4 } },
      { label: "Say it was handled appropriately", effects: { trust: -9, govt: -5, morale: -3, culture: -3 } },
    ],
  },
];

export const POOL_EVENTS: GameEvent[] = [
  {
    id: "heatwave",
    title: "Heatwave",
    category: "operations",
    window: ANY,
    repeatable: true,
    cooldown: 10,
    weight: 3,
    condition: (s) => isSummer(s.date.month),
    body: (s) =>
      "Forty-plus degrees for the third day. Rails are buckling in the west, " +
      (s.fleet.some((f) => f.id === "S") ? "the non-air-conditioned S sets are ovens, " : "") +
      "and the evening peak is a mess.",
    choices: [
      { label: "Impose heat speed limits and send out track patrols", effects: { cash: -4, safety: 2, trust: -1 } },
      { label: "Run the normal timetable and hope", effects: { safety: -2, trust: -3 } },
      { label: "Hand out free water and bus backup at key stations", detail: "Good optics.", effects: { cash: -3, trust: 2 } },
    ],
  },
  {
    id: "graffiti",
    title: "Graffiti Everywhere",
    category: "media",
    window: ANY,
    weight: 2,
    body: "A tabloid photo spread shows carriages covered inside and out with graffiti. 'Is this the best Sydney can do?'",
    choices: [
      {
        label: "Fund a clean-trains program",
        detail: "Trains cleaned before they run.",
        project: { id: "clean_trains", name: "Clean trains program", tags: ["project"], months: 12, totalCost: 24, onComplete: { trust: 5, morale: 1 } },
      },
      { label: "More transit police on the night trains", effects: { cash: -5, trust: 2, morale: 1 } },
      { label: "Ignore it", effects: { trust: -2 } },
    ],
  },
  {
    id: "minister_photo_op",
    title: "The Minister Wants a Photo",
    category: "politics",
    window: ANY,
    repeatable: true,
    cooldown: 14,
    weight: 2,
    body: "The Minister wants to announce a 'new era of reliability' at Central tomorrow, standing next to you. On-time running hasn't moved.",
    choices: [
      { label: "Stand beside the Minister", tags: ["politics"], effects: { govt: 4, trust: -1, morale: -1 } },
      { label: "Politely decline", tags: ["transparency"], effects: { govt: -3, trust: 1 } },
    ],
  },
  {
    id: "dirty_trains",
    title: "Front Page: 'Third World Trains'",
    category: "media",
    window: ANY,
    repeatable: true,
    cooldown: 12,
    condition: (s) => s.stats.trust < 40,
    weight: 2,
    body: "A tabloid splash compares CityRail to a developing-world railway, with pictures to match.",
    choices: [
      { label: "Front the media with honest numbers and a plan", tags: ["transparency"], effects: { trust: 3, govt: -1 } },
      { label: "Launch a slick advertising campaign", effects: { cash: -6, trust: 2, morale: -1 } },
      { label: "Ignore it", effects: { trust: -2 } },
    ],
  },
  {
    id: "whistleblower",
    title: "The Whistleblower",
    category: "safety",
    window: ANY,
    weight: 2,
    condition: (s) => s.systems.culture < 45,
    body: "A signaller has written to you directly. Signal box fatigue logs are being falsified to make rosters look compliant, and supervisors know.",
    choices: [
      { label: "Protect the signaller and launch an independent investigation", tags: ["safety", "transparency"], effects: { culture: 6, morale: 2, govt: -2, cash: -2 } },
      { label: "Handle it quietly through line management", effects: { culture: -4 }, followUp: { eventId: "cover_up_leak", inMonths: 4 } },
    ],
  },
  {
    id: "overtime_blowout",
    title: "Treasury Asks About Overtime",
    category: "finance",
    window: ANY,
    repeatable: true,
    cooldown: 12,
    condition: (s) => s.systems.crew < 45,
    body: "Treasury has noticed the overtime bill. A letter from the Secretary asks, politely, what you intend to do about it.",
    choices: [
      {
        label: "Fund a recruitment and training drive",
        project: { id: "crew_drive", name: "Crew recruitment drive", tags: ["industrial"], months: 12, totalCost: 30, onComplete: { crew: 12, morale: 3 } },
      },
      { label: "Cap overtime hard", effects: { crew: -4, morale: -3, govt: 3, trust: -2 } },
    ],
  },
  {
    id: "treasury_squeeze",
    title: "Treasury Wants Savings",
    category: "finance",
    window: ANY,
    repeatable: true,
    cooldown: 18,
    condition: (s) => s.stats.govt < 40,
    weight: 2,
    body: "Confidence in CityRail is low in Cabinet. Treasury wants a 3% efficiency dividend from your operating budget.",
    choices: [
      { label: "Accept the cut", effects: { govt: 4, flags: { subsidyBoost: -3 } } },
      { label: "Fight it at Cabinet", tags: ["politics"], effects: { govt: -3, morale: 1 } },
      { label: "Offer up the head office instead", effects: { govt: 2, morale: -4, cash: 10 } },
    ],
  },
  {
    id: "funding_offer",
    title: "An Offer from the Premier's Office",
    category: "politics",
    window: ANY,
    repeatable: true,
    cooldown: 24,
    condition: (s) => s.stats.govt >= 58,
    body: "Cabinet trusts you. The Premier's office offers a one-off capital injection, as long as it is spent somewhere voters can see.",
    choices: [
      {
        label: "Station upgrades with lifts and accessible access",
        effects: { cash: 80, govt: 2 },
        project: { id: "easy_access", name: "Station accessibility upgrades", tags: ["project"], months: 24, totalCost: 80, legacy: 1, onComplete: { trust: 5 } },
      },
      {
        label: "Track and signal renewals nobody will notice",
        effects: { cash: 80, govt: -1 },
        project: { id: "renewals", name: "Track and signal renewals", tags: ["signalling"], months: 24, totalCost: 80, onComplete: { track: 7, signalling: 5 } },
      },
    ],
  },
  {
    id: "union_safety_reps",
    title: "Joint Safety Committees",
    category: "industrial",
    window: ANY,
    condition: (s) => s.stats.morale < 50,
    body: "The unions propose joint safety committees at every depot, with the power to stop unsafe work.",
    choices: [
      { label: "Agree, with real powers", tags: ["safety", "negotiation"], effects: { culture: 6, morale: 5, govt: -2 } },
      { label: "Agree to advisory committees only", effects: { culture: 2, morale: 1 } },
      { label: "Refuse", effects: { morale: -4, govt: 1 } },
    ],
  },
  {
    id: "consultants",
    title: "The Consultants' Report",
    category: "finance",
    window: ANY,
    weight: 1,
    body: "The Board commissioned a review from a big consultancy. Its headline: merge depots, outsource cleaning and cut 400 jobs.",
    choices: [
      { label: "Implement it", effects: { cash: 30, morale: -9, govt: 3, culture: -2 } },
      { label: "Take the good bits, shelve the rest", effects: { cash: 10, morale: -2 } },
      { label: "Shelve it", effects: { govt: -2, morale: 2 } },
    ],
  },
  {
    id: "regional_mp",
    title: "A Marginal Seat",
    category: "politics",
    window: ANY,
    repeatable: true,
    cooldown: 20,
    body: "A government MP in a marginal outer-suburban seat wants extra peak services to their station before the next election.",
    choices: [
      { label: "Find the trains", tags: ["politics"], effects: { govt: 4, crew: -2, fleet: -1 } },
      { label: "Explain that there are no spare trains", tags: ["transparency"], effects: { govt: -2, trust: 1 } },
    ],
  },
  {
    id: "staff_assaults",
    title: "Staff Under Attack",
    category: "industrial",
    window: ANY,
    weight: 1,
    body: "Assaults on station staff and guards have doubled. Night-shift workers say they feel abandoned.",
    choices: [
      { label: "Fund more transit officers and CCTV", effects: { cash: -12, morale: 5, trust: 2 } },
      { label: "Ask police for more patrols", tags: ["politics"], effects: { govt: -1, morale: 2 } },
    ],
  },
  {
    id: "fare_evasion",
    title: "Fare Evasion",
    category: "finance",
    window: ANY,
    weight: 1,
    condition: (s) => !s.flags.smartcard,
    body: "An audit finds fare evasion costing tens of millions a year. Gated stations are few and staff are thin on the ground.",
    choices: [
      {
        label: "Install ticket barriers at 30 more stations",
        project: { id: "barriers", name: "Ticket barrier rollout", tags: ["project"], months: 18, totalCost: 40, onComplete: { cash: 30, trust: -1 } },
      },
      { label: "Run blitzes with revenue protection officers", effects: { cash: 6, trust: -2 } },
    ],
  },
  {
    id: "signal_box_fire",
    title: "Fire in a Signal Box",
    category: "operations",
    window: ANY,
    weight: 1,
    condition: (s) => s.systems.signalling < 50,
    body: "An electrical fire has gutted a 1920s relay room. Trains through the junction are being hand-signalled.",
    choices: [
      {
        label: "Rebuild it with modern computer interlocking",
        detail: "Better than before.",
        project: { id: "interlocking", name: "Computer interlocking rebuild", tags: ["signalling"], months: 10, totalCost: 45, onComplete: { signalling: 6, safety: 2 } },
        effects: { trust: -3 },
      },
      { label: "Restore the old equipment fast", effects: { cash: -12, trust: -2, signalling: -1 } },
    ],
  },
];

export const INCIDENT_EVENTS: GameEvent[] = [
  {
    id: "signal_failure",
    title: "Signal Failure Cripples the Peak",
    category: "operations",
    incident: "minor",
    window: ANY,
    repeatable: true,
    cooldown: 5,
    weight: 3,
    body: "A signal failure at a major junction has stopped the evening peak. Trains are backed up across three lines and platforms are dangerously full.",
    choices: [
      { label: "Apologise and declare a free travel day", tags: ["transparency"], effects: { trust: 2, cash: -3 } },
      { label: "Blame decades of under-investment, publicly", tags: ["politics"], effects: { trust: 1, govt: -3, railAttitude: 3 } },
      { label: "Fix it and say nothing", effects: { trust: -3 } },
    ],
  },
  {
    id: "wires_down",
    title: "Overhead Wires Down",
    category: "operations",
    incident: "minor",
    window: ANY,
    repeatable: true,
    cooldown: 6,
    weight: 2,
    body: "The overhead wiring has come down on a main line. Hundreds of passengers have been stuck in a hot train for an hour.",
    choices: [
      { label: "Detrain passengers along the track with staff escorts", effects: { safety: -1, trust: 1 } },
      { label: "Wait for a rescue train", detail: "Safer, slower, angrier.", effects: { trust: -3, safety: 1 } },
    ],
  },
  {
    id: "train_breakdown",
    title: "Breakdown on the Bridge",
    category: "operations",
    incident: "minor",
    window: ANY,
    repeatable: true,
    cooldown: 6,
    weight: 2,
    body: (s) => `A ${s.fleet[0]?.name ?? "train"} has failed on the Harbour Bridge in the morning peak, blocking the North Shore line.`,
    choices: [
      { label: "Order a fleet-wide inspection of that class", effects: { cash: -4, fleet: 2, trust: -1 } },
      { label: "Push it clear and move on", effects: { trust: -2, fleet: -1 } },
    ],
  },
  {
    id: "spad_near_miss",
    title: "Near Miss: Red Signal Passed",
    category: "safety",
    incident: "serious",
    window: ANY,
    repeatable: true,
    cooldown: 12,
    weight: 2,
    body: (s) =>
      "A suburban train passed a red signal at speed and stopped 80 metres short of another train. Nobody was hurt. " +
      (s.flags.atp ? "Train protection on that section stopped it." : "Nothing on the train could have stopped it."),
    choices: [
      { label: "Treat it as a system failure and investigate root causes", tags: ["safety"], effects: { culture: 5, safety: 2, morale: 2, trust: -2 } },
      { label: "Stand the driver down and blame human error", effects: { culture: -5, morale: -6, govt: 2, trust: -1 } },
    ],
  },
  {
    id: "derailment",
    title: "Derailment",
    category: "crisis",
    incident: "serious",
    window: ANY,
    repeatable: true,
    cooldown: 18,
    weight: 1,
    condition: (s) => s.stats.safety < 50,
    body: (s) =>
      "A train has derailed at low speed on a worn set of points. Several passengers are injured; none critically. " +
      `Coming after Waterfall, the reaction is savage.${s.systems.track < 45 ? " The track inspection records are not good." : ""}`,
    choices: [
      {
        label: "Emergency points and track audit across the network",
        tags: ["safety", "transparency"],
        effects: { trust: -5, govt: -4, cash: -20, track: 4, culture: 3 },
      },
      { label: "Fix the site and blame a contractor", effects: { trust: -9, govt: -2, culture: -4 } },
    ],
  },
];
