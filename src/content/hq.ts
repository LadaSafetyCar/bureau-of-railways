// Headquarters facilities (like Motorsport Manager's HQ buildings) and research projects
// (like car part development). Levels 0-3. Costs in $M, running costs in $M a month.
import type { FacilityId } from "../engine/types";

export interface FacilityDef {
  id: FacilityId;
  name: string;
  blurb: string;
  /** What each level does, shown to the player. */
  perLevel: string;
  /** Build cost and months for levels 1, 2, 3. */
  cost: [number, number, number];
  months: [number, number, number];
  /** Base running cost per month: level 1 pays 1x, level 2 3x, level 3 6x. */
  upkeep: number;
}

export const FACILITIES: FacilityDef[] = [
  { id: "control", name: "Network Control Centre", blurb: "One room that sees the whole network, instead of dozens of signal boxes phoning each other.", perLevel: "+1.5% on-time running", cost: [40, 110, 240], months: [12, 18, 24], upkeep: 0.4 },
  { id: "college", name: "Training College", blurb: "Train drivers, guards and signallers in-house rather than poaching them.", perLevel: "Crew levels settle 4 points higher; morale +1", cost: [20, 55, 120], months: [9, 12, 18], upkeep: 0.3 },
  { id: "depots", name: "Maintenance Depots", blurb: "Modern sheds, wheel lathes and parts stores at the big depots.", perLevel: "Fleet condition settles 4 points higher; zoo fleet penalty -25%", cost: [35, 100, 210], months: [12, 18, 24], upkeep: 0.5 },
  { id: "academy", name: "Safety Academy", blurb: "Investigation, human factors and safety leadership training for every manager.", perLevel: "Safety culture grows every month", cost: [15, 45, 90], months: [8, 12, 15], upkeep: 0.2 },
  { id: "info", name: "Customer Information Centre", blurb: "Real-time information, a proper call centre and a passenger charter.", perLevel: "+2 Public Trust target", cost: [15, 45, 105], months: [8, 12, 18], upkeep: 0.25 },
  { id: "lab", name: "Engineering Lab", blurb: "Your own R&D capability. Required for research; higher levels unlock advanced projects.", perLevel: "Unlocks research tiers; research 15% faster", cost: [25, 75, 180], months: [10, 15, 20], upkeep: 0.4 },
];

export interface ResearchDef {
  id: string;
  name: string;
  blurb: string;
  lab: number;
  requires?: string[];
  months: number;
  cost: number;
  effect: string;
}

export const RESEARCH: ResearchDef[] = [
  { id: "vigilance2", name: "Smart driver vigilance", blurb: "A vigilance system that watches for real responses, not a pedal held down.", lab: 1, months: 8, cost: 10, effect: "Safety +3, safety culture +3; unlocks smart vigilance and camera doors in the train designer" },
  { id: "predictive", name: "Predictive maintenance analytics", blurb: "Sensors and data to fix trains before they fail in service.", lab: 1, months: 12, cost: 18, effect: "Fleet condition settles 5 points higher; unlocks condition-monitored bogies" },
  { id: "regen", name: "Regenerative braking retrofit", blurb: "Feed braking energy back into the 1500 V DC overhead.", lab: 1, months: 12, cost: 20, effect: "Saves $1.5M a month in energy; unlocks AC regenerative traction" },
  { id: "alu_body", name: "Lightweight aluminium bodies", blurb: "Welded aluminium car bodies for your own train designs.", lab: 1, months: 10, cost: 12, effect: "Unlocks the aluminium double-deck body in the train designer" },
  { id: "dwell", name: "Fast-dwell double-deck design", blurb: "Wider doors and vestibules so double-deckers stop for less time.", lab: 2, requires: ["predictive"], months: 16, cost: 30, effect: "On-time running +2%, crowding relief on every line; unlocks the wide-vestibule body" },
  { id: "etcs_integration", name: "In-house ETCS integration", blurb: "Your own team that can fit and maintain train protection across a mixed fleet.", lab: 2, requires: ["vigilance2"], months: 18, cost: 35, effect: "Signalling settles 6 points higher; train protection projects 15% cheaper; unlocks ETCS onboard" },
  { id: "steerable_bogies", name: "Steerable bogies", blurb: "Wheelsets that turn into curves, for Sydney's tight inner-city alignments.", lab: 2, requires: ["predictive"], months: 14, cost: 25, effect: "Unlocks steerable bogies in the train designer" },
  { id: "bess", name: "Trackside battery storage", blurb: "Battery banks that store braking energy and support weak power sections.", lab: 2, requires: ["regen"], months: 18, cost: 40, effect: "Saves another $2M a month; track +3" },
  { id: "hybrid", name: "Battery-hybrid intercity concept", blurb: "A train that runs under the wires and on batteries beyond them.", lab: 3, requires: ["bess", "dwell"], months: 24, cost: 60, effect: "Legacy +2, trust +4, fleet condition +4; unlocks battery-hybrid traction" },
  { id: "export", name: "Licensing your technology", blurb: "Sell what you have built to other railways.", lab: 3, requires: ["etcs_integration", "bess"], months: 12, cost: 15, effect: "Earns $3M a month; Government Confidence +4" },
];

export const RESEARCH_BY_ID: Record<string, ResearchDef> = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));
export const FACILITY_BY_ID = Object.fromEntries(FACILITIES.map((f) => [f.id, f])) as Record<FacilityId, FacilityDef>;
