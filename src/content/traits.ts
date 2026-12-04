// CEO character creation: pick one Background (where you came from) and one Character (how you work).
// Start effects are applied once, before play. Other fields change how later choices land.
import type { Trait } from "../engine/types";

const list: Trait[] = [
  // ---------- Backgrounds ----------
  {
    id: "engineer",
    name: "Railway Engineer",
    kind: "background",
    blurb: "Thirty years from cadet to chief engineer. You know what a relay room smells like when it is about to fail.",
    start: { safety: 6, morale: 2, govt: -3, culture: 5 },
    gainMultiplier: { signalling: 1.2, track: 1.15 },
    costMultiplier: { signalling: 0.85 },
  },
  {
    id: "treasury",
    name: "Treasury Mandarin",
    kind: "background",
    blurb: "You ran the numbers on every rail bailout of the 1990s. Ministers return your calls. Drivers do not.",
    start: { govt: 8, cash: 50, morale: -4 },
    gainMultiplier: { govt: 1.15 },
    costMultiplier: { finance: 0.9, tender: 0.92 },
  },
  {
    id: "unionist",
    name: "Former Union Organiser",
    kind: "background",
    blurb: "You started as a guard and spent a decade at the union. The rank and file trust you; Macquarie Street is wary.",
    start: { morale: 10, govt: -4, crew: 3 },
    gainMultiplier: { morale: 1.2 },
    tagBonus: { negotiation: 1.25 },
    costMultiplier: { industrial: 0.85 },
  },
  {
    id: "overseas",
    name: "Overseas Operator",
    kind: "background",
    blurb: "Hired from a big Asian metro operator. You have seen what a railway can be, and the press loves the accent.",
    start: { trust: 3, safety: 3, morale: -3 },
    costMultiplier: { import: 0.9 },
    tagBonus: { modernise: 1.2 },
  },
  {
    id: "staffer",
    name: "Political Staffer",
    kind: "background",
    blurb: "Chief of staff to two transport ministers. You know where the bodies are buried, and who buried them.",
    start: { govt: 10, trust: -2, morale: -2 },
    gainMultiplier: { govt: 1.2 },
    tagBonus: { politics: 1.25 },
  },

  // ---------- Characters ----------
  {
    id: "straight",
    name: "Straight Shooter",
    kind: "character",
    blurb: "You tell the public the truth, even when the Minister's office would rather you didn't.",
    start: { trust: 3 },
    tagBonus: { transparency: 1.4 },
    gainMultiplier: { govt: 0.85 },
  },
  {
    id: "dealmaker",
    name: "Dealmaker",
    kind: "character",
    blurb: "Every problem is a negotiation. Every negotiation has a price, and you usually pay less of it.",
    start: { govt: 2 },
    costMultiplier: { negotiation: 0.8, tender: 0.92 },
    tagBonus: { negotiation: 1.15 },
  },
  {
    id: "perfectionist",
    name: "Perfectionist",
    kind: "character",
    blurb: "Nothing leaves the depot until it is right. Safety improves; schedules and budgets suffer.",
    start: { safety: 2 },
    gainMultiplier: { safety: 1.2, culture: 1.2 },
    costMultiplier: { project: 1.1, signalling: 1.05, tender: 1.05 },
  },
  {
    id: "showman",
    name: "Showman",
    kind: "character",
    blurb: "Hi-vis on, cameras rolling. The public loves you; the engineers roll their eyes.",
    start: { trust: 4, morale: -1 },
    gainMultiplier: { trust: 1.25, safety: 0.9 },
  },
  {
    id: "steady",
    name: "Steady Hand",
    kind: "character",
    blurb: "Unflappable. Bad news lands softer on your watch, but you rarely set the world on fire.",
    start: {},
    shockMultiplier: 0.8,
    gainMultiplier: { trust: 0.95 },
  },
];

export const TRAITS: Record<string, Trait> = Object.fromEntries(list.map((t) => [t.id, t]));
export const BACKGROUNDS = list.filter((t) => t.kind === "background");
export const CHARACTERS = list.filter((t) => t.kind === "character");
