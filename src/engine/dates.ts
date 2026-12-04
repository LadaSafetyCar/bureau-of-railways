import type { GameDate } from "./types";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const d = (year: number, month: number): GameDate => ({ year, month });

export function monthIndex(g: GameDate): number {
  return g.year * 12 + (g.month - 1);
}

export function fromIndex(i: number): GameDate {
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}

export function addMonths(g: GameDate, n: number): GameDate {
  return fromIndex(monthIndex(g) + n);
}

export function monthsBetween(a: GameDate, b: GameDate): number {
  return monthIndex(b) - monthIndex(a);
}

export function sameMonth(a: GameDate, b: GameDate): boolean {
  return monthIndex(a) === monthIndex(b);
}

export function inWindow(g: GameDate, from: GameDate, to: GameDate): boolean {
  const i = monthIndex(g);
  return i >= monthIndex(from) && i <= monthIndex(to);
}

export function formatDate(g: GameDate, long = false): string {
  return `${(long ? MONTHS_LONG : MONTHS)[g.month - 1]} ${g.year}`;
}
