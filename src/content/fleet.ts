// CityRail's electric and diesel fleet in early 2003.
// Car counts and build years are rounded approximations, good enough for gameplay.
import type { FleetClass } from "../engine/types";

export const INITIAL_FLEET: FleetClass[] = [
  { id: "S", name: "S sets (stainless double-deck)", family: "Comeng/Goninan legacy", cars: 440, builtYear: 1975, role: "Suburban" },
  { id: "K", name: "K sets", family: "Comeng/Goninan legacy", cars: 160, builtYear: 1983, role: "Suburban" },
  { id: "C", name: "C sets", family: "Comeng/Goninan legacy", cars: 56, builtYear: 1987, role: "Suburban" },
  { id: "T", name: "Tangara (T and G sets)", family: "Goninan Tangara", cars: 447, builtYear: 1991, role: "Suburban / outer suburban" },
  { id: "M", name: "Millennium train (M sets)", family: "EDi Rail Millennium", cars: 80, builtYear: 2002, role: "Suburban (still being delivered)" },
  { id: "V", name: "V sets (intercity double-deck)", family: "Comeng/Goninan legacy", cars: 220, builtYear: 1980, role: "Intercity" },
  { id: "END", name: "Endeavour railcars", family: "ABB diesel", cars: 30, builtYear: 1995, role: "Regional diesel" },
];
