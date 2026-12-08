# CityRail: On the Right Track

An alt-history rail management game. You become CEO of CityRail the morning after the 2003 Waterfall disaster and run Sydney's railway, one month at a time. The game is deterministic and runs entirely in your browser, with no AI and no server.

**Current version:** a playable Realist-mode slice from February 2003 to the March 2007 state election, ending with an interim review. Each month you run the railway from dials, as in Football Manager or Motorsport Manager: the timetable, the maintenance plan, crew recruitment and overtime, safety and customer spending, fares, pay negotiations at a bargaining table, and standing orders for the executives who handle routine incidents. Each plan screen forecasts the result before you commit. You also manage an executive team and the Board, run 12 lines on an animated 2D network map, build HQ facilities and research new technology, design your own trains, and handle the Minister, the rail union and press conferences. See [docs/DESIGN.md](docs/DESIGN.md) for the full design and the roadmap.

## Play it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev        # opens a local server, usually http://localhost:5173
```

To build a version you can keep: `npm run build`, then `npm run preview` (or serve the `dist/` folder).

Your game autosaves in the browser. **Export** downloads a save file and **Import** loads one.

## Other commands

| Command | What it does |
| --- | --- |
| `npm test` | Engine tests (determinism, flow, scoring, content, lines, HQ, research, stakeholders) |
| `npm run sim` | Plays 120 bot games and prints average outcomes, for balancing |
| `npm run sim -- full` | The same for the full 2003-2026 campaign |
| `npm run sim -- verbose` | Prints one bot game decision by decision |
| `npm run typecheck` | TypeScript check |

## Where things live

| Folder | Contents |
| --- | --- |
| `src/engine/` | The rules: monthly simulation, effects, scoring, save files. No React. |
| `src/content/` | Everything you'd edit to change the story: CEO traits, starting fleet, election dates, events and tenders. |
| `src/ui/` | The React screens. |
| `scripts/simulate.ts` | The balance bot. |
| `tests/` | Vitest tests. |
