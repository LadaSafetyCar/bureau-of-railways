// Seeded random numbers (mulberry32). The generator's state lives in GameState.rng,
// so the same seed and the same choices always produce the same game.
import type { GameState } from "./types";

export function nextRandom(s: GameState): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function chance(s: GameState, p: number): boolean {
  return nextRandom(s) < p;
}

export function pickWeighted<T>(s: GameState, items: T[], weight: (t: T) => number): T | undefined {
  const total = items.reduce((sum, i) => sum + Math.max(0, weight(i)), 0);
  if (total <= 0) return undefined;
  let r = nextRandom(s) * total;
  for (const item of items) {
    r -= Math.max(0, weight(item));
    if (r < 0) return item;
  }
  return items[items.length - 1];
}

export function seedFromString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
