// CityRail's lines in 2003, simplified, with a schematic 2D map.
// Weights are each line's rough share of patronage; loads are peak loading as % of seats.
// All figures are gameplay approximations.

export interface Station {
  id: string;
  name: string;
  x: number;
  y: number;
  major?: boolean;
}

export const STATIONS: Record<string, Station> = Object.fromEntries(
  ([
    ["bondi", "Bondi Junction", 760, 440],
    ["martin", "Martin Place", 650, 420],
    ["wynyard", "Wynyard", 610, 380, true],
    ["northsyd", "North Sydney", 625, 320],
    ["chatswood", "Chatswood", 620, 250, true],
    ["hornsby", "Hornsby", 560, 150, true],
    ["gosford", "Gosford", 640, 80, true],
    ["newcastle", "Newcastle", 760, 40, true],
    ["maitland", "Maitland", 880, 28],
    ["central", "Central", 600, 450, true],
    ["redfern", "Redfern", 585, 475],
    ["strathfield", "Strathfield", 455, 440, true],
    ["epping", "Epping", 480, 320],
    ["lidcombe", "Lidcombe", 400, 460],
    ["granville", "Granville", 340, 450],
    ["parramatta", "Parramatta", 330, 405, true],
    ["blacktown", "Blacktown", 245, 385],
    ["penrith", "Penrith", 150, 385, true],
    ["katoomba", "Katoomba", 80, 340],
    ["lithgow", "Lithgow", 35, 290],
    ["liverpool", "Liverpool", 300, 560, true],
    ["glenfield", "Glenfield", 285, 615],
    ["campbelltown", "Campbelltown", 250, 670, true],
    ["sydenham", "Sydenham", 560, 520],
    ["bankstown", "Bankstown", 430, 530],
    ["airport", "Airport", 600, 570],
    ["easthills", "East Hills", 450, 600],
    ["hurstville", "Hurstville", 525, 590],
    ["sutherland", "Sutherland", 520, 650, true],
    ["cronulla", "Cronulla", 600, 680],
    ["waterfall", "Waterfall", 470, 705],
    ["wollongong", "Wollongong", 430, 760, true],
  ] as [string, string, number, number, boolean?][]).map(([id, name, x, y, major]) => [id, { id, name, x, y, major }]),
);

export interface LineDef {
  id: string;
  name: string;
  color: string;
  weight: number;
  /** Peak load as % of seats in 2003. */
  load: number;
  stations: string[];
  /** Starting condition offsets from the network average. */
  track: number;
  signalling: number;
  intercity?: boolean;
}

export const LINES: LineDef[] = [
  { id: "northshore", name: "North Shore", color: "#f2b705", weight: 0.12, load: 118, stations: ["central", "wynyard", "northsyd", "chatswood", "hornsby"], track: 0, signalling: -3 },
  { id: "western", name: "Western", color: "#ff8a3d", weight: 0.16, load: 128, stations: ["central", "redfern", "strathfield", "parramatta", "blacktown", "penrith"], track: 2, signalling: 0 },
  { id: "northern", name: "Northern", color: "#e74c3c", weight: 0.08, load: 104, stations: ["central", "strathfield", "epping", "hornsby"], track: -2, signalling: -2 },
  { id: "innerwest", name: "Inner West", color: "#b98cff", weight: 0.07, load: 100, stations: ["central", "redfern", "strathfield", "lidcombe", "liverpool"], track: 0, signalling: 0 },
  { id: "south", name: "South", color: "#2ecc71", weight: 0.09, load: 112, stations: ["central", "strathfield", "granville", "liverpool", "glenfield", "campbelltown"], track: -3, signalling: -2 },
  { id: "bankstown", name: "Bankstown", color: "#e67e22", weight: 0.06, load: 96, stations: ["central", "sydenham", "bankstown", "lidcombe"], track: -4, signalling: -4 },
  { id: "easthills", name: "Airport & East Hills", color: "#1abc9c", weight: 0.07, load: 98, stations: ["central", "airport", "easthills", "glenfield", "campbelltown"], track: 4, signalling: 3 },
  { id: "illawarra", name: "Eastern Suburbs & Illawarra", color: "#4fa3ff", weight: 0.14, load: 116, stations: ["bondi", "martin", "central", "sydenham", "hurstville", "sutherland", "cronulla"], track: -1, signalling: -4 },
  { id: "bluemtns", name: "Blue Mountains", color: "#f5d76e", weight: 0.03, load: 82, stations: ["penrith", "katoomba", "lithgow"], track: -6, signalling: -3, intercity: true },
  { id: "centralcoast", name: "Central Coast & Newcastle", color: "#ff6b6b", weight: 0.06, load: 104, stations: ["hornsby", "gosford", "newcastle"], track: -2, signalling: -2, intercity: true },
  { id: "southcoast", name: "South Coast", color: "#5dade2", weight: 0.04, load: 90, stations: ["sutherland", "waterfall", "wollongong"], track: -3, signalling: -8, intercity: true },
  { id: "hunter", name: "Hunter", color: "#a3a3a3", weight: 0.02, load: 70, stations: ["newcastle", "maitland"], track: -10, signalling: -6, intercity: true },
];

export const LINE_BY_ID: Record<string, LineDef> = Object.fromEntries(LINES.map((l) => [l.id, l]));
export const TOTAL_WEIGHT = LINES.reduce((n, l) => n + l.weight, 0);
