// Train designer parts, like Motorsport Manager's car parts. Every design is one option per slot.
// Ratings are 0-100 around a baseline of 50 (an early-2000s Sydney double-decker).
// Costs are $M per car. Better parts unlock through research in the HQ.

export type PartSlot = "body" | "traction" | "bogies" | "doors" | "interior" | "safety" | "builder";

export interface PartDef {
  id: string;
  name: string;
  blurb: string;
  /** Changes to the design's ratings. */
  capacity?: number;
  reliability?: number;
  comfort?: number;
  dwell?: number;
  /** One-off Safety gain when the fleet enters service. */
  safety?: number;
  /** Change to the price of each car, $M. */
  cost: number;
  /** Extra months before delivery. */
  lead?: number;
  /** Research project that unlocks this part. */
  requires?: string;
  // Body only
  deck?: "single" | "double";
  // Traction only
  energySaving?: number; // $M a month per 100 cars
  // Builder only
  family?: string;
  govt?: number;
}

export const SLOTS: { id: PartSlot; label: string }[] = [
  { id: "body", label: "Body" },
  { id: "traction", label: "Traction" },
  { id: "bogies", label: "Bogies and suspension" },
  { id: "doors", label: "Doors" },
  { id: "interior", label: "Interior" },
  { id: "safety", label: "Safety systems" },
  { id: "builder", label: "Builder" },
];

export const PARTS: Record<PartSlot, PartDef[]> = {
  body: [
    { id: "single", name: "Single-deck, three doors a side", blurb: "Quick to board but carries fewer people.", deck: "single", capacity: -18, dwell: 16, comfort: -3, cost: 2.0 },
    { id: "double", name: "Double-deck, two doors a side", blurb: "The Sydney standard. Lots of seats, slow to empty at busy stations.", deck: "double", capacity: 10, dwell: -10, cost: 2.4 },
    { id: "double_wide", name: "Double-deck, wide vestibules", blurb: "Bigger vestibules and doors at the car ends.", deck: "double", capacity: 7, dwell: 4, comfort: 3, cost: 2.7, requires: "dwell" },
    { id: "alu", name: "Lightweight aluminium double-deck", blurb: "Lighter body, less wear on track and bogies.", deck: "double", capacity: 10, dwell: -8, reliability: 5, cost: 2.6, requires: "alu_body" },
  ],
  traction: [
    { id: "camshaft", name: "Camshaft DC control", blurb: "Old, cheap, proven. Jerky and power hungry.", reliability: -6, comfort: -4, cost: -0.3 },
    { id: "chopper", name: "Chopper control", blurb: "What the Tangaras use. Solid and familiar to the depots.", cost: 0 },
    { id: "ac_regen", name: "AC IGBT drives with regenerative braking", blurb: "Modern drives that put braking energy back into the wires.", reliability: 8, comfort: 2, cost: 0.3, energySaving: 0.4, requires: "regen" },
    { id: "hybrid", name: "Battery-hybrid", blurb: "Runs under the wires and on batteries beyond them.", reliability: 4, comfort: 3, cost: 0.8, energySaving: 0.6, requires: "hybrid" },
  ],
  bogies: [
    { id: "coil", name: "Coil-spring bogies", blurb: "Simple and rough riding.", cost: 0 },
    { id: "air", name: "Air suspension", blurb: "A smoother ride, a little more to maintain.", comfort: 8, reliability: -1, cost: 0.15 },
    { id: "monitored", name: "Condition-monitored bogies", blurb: "Sensors report wear before it becomes a failure.", reliability: 10, comfort: 4, cost: 0.2, requires: "predictive" },
    { id: "steerable", name: "Steerable bogies", blurb: "Wheelsets that turn into curves. Quieter, and kinder to the track.", reliability: 6, comfort: 7, cost: 0.35, requires: "steerable_bogies" },
  ],
  doors: [
    { id: "plug", name: "Plug doors", blurb: "Quiet and well sealed, but slow to open and close.", comfort: 3, dwell: -3, cost: 0 },
    { id: "sliding", name: "Wide sliding doors", blurb: "Faster boarding, more draughts.", dwell: 8, comfort: -2, cost: 0.1 },
    { id: "camera", name: "Sliding doors with platform cameras", blurb: "Guards see every door from the cab. Faster and safer departures.", dwell: 10, safety: 1, cost: 0.2, requires: "vigilance2" },
  ],
  interior: [
    { id: "bench", name: "Bench seats, no air-conditioning", blurb: "Cheap and crowded. Passengers will notice.", capacity: 5, comfort: -12, cost: -0.15 },
    { id: "standard", name: "Reversible seats and air-conditioning", blurb: "What passengers expect.", cost: 0 },
    { id: "premium", name: "Premium: screens, CCTV, better seats", blurb: "Real-time information and a feeling of safety.", comfort: 10, cost: 0.2 },
    { id: "accessible", name: "Accessible: wide aisles and multi-purpose areas", blurb: "Room for wheelchairs, prams and luggage.", comfort: 6, capacity: -3, dwell: 3, cost: 0.15 },
  ],
  safety: [
    { id: "deadman", name: "Deadman pedal only", blurb: "The system that failed at Waterfall.", safety: 0, cost: 0 },
    { id: "tpws", name: "Vigilance and train-stop protection", blurb: "A vigilance alarm plus automatic stops at red signals.", safety: 3, cost: 0.1 },
    { id: "smart", name: "Smart vigilance and data logging", blurb: "Monitors real driver responses and records everything.", safety: 5, cost: 0.15, requires: "vigilance2" },
    { id: "etcs", name: "ETCS onboard", blurb: "Full train protection, ready for in-cab signalling.", safety: 7, reliability: 2, cost: 0.3, requires: "etcs_integration" },
  ],
  builder: [
    { id: "goninan", name: "United Goninan, Broadmeadow", blurb: "Builds the Tangaras. Same family as much of the fleet.", family: "Goninan Tangara", govt: 2, cost: 0.2, lead: 2 },
    { id: "edi", name: "EDi Rail, Cardiff", blurb: "Builds the Millennium trains. Local jobs, a mixed record.", family: "EDi Rail Millennium", govt: 3, reliability: -3, cost: 0.2, lead: 3 },
    { id: "europe", name: "European import", blurb: "A proven overseas platform, adapted for Sydney.", family: "Alstom", reliability: 3, cost: 0, lead: 0 },
    { id: "asia", name: "Asian import", blurb: "The cheapest bid. Unions and local industry will be unhappy.", family: "Hyundai Rotem", govt: -3, reliability: -4, cost: -0.4, lead: -2 },
  ],
};

export const PART_BY_ID: Record<PartSlot, Record<string, PartDef>> = Object.fromEntries(
  Object.entries(PARTS).map(([slot, list]) => [slot, Object.fromEntries(list.map((p) => [p.id, p]))]),
) as Record<PartSlot, Record<string, PartDef>>;

/** The first design every player starts from: a Tangara-like double-decker. */
export const STARTER_PARTS: Record<PartSlot, string> = {
  body: "double", traction: "chopper", bogies: "coil", doors: "plug", interior: "standard", safety: "tpws", builder: "goninan",
};

/** Fleet sizes you can order, in cars. */
export const ORDER_SIZES = [40, 80, 160, 320];
