# Balance: Is World Class Reachable by 2026?

This note answers Jonathan's question from 4 December 2026: can a player reach World Class over the full 23-year run, or should the ceiling be lower?

## Short answer

Yes. World Class (90+) stays reachable, but only with near-perfect play across the whole run. Replaying real history scores around the low 60s to about 70 (Solid, Unremarkable). Good play lands in Best in Australia (75-89).

## Real-world anchors

- **Punctuality target.** Sydney's target is 92% of peak trains on time (within 5 minutes). After the September 2005 timetable, punctuality generally exceeded 92%, and FY2015-16 was 94.2%. Waterfall in January 2003 was a low point, and 2015 dipped to just above 80%. Source: NSW Audit Office, [Passenger Rail Punctuality](https://www.audit.nsw.gov.au/our-work/reports/passenger-rail-punctuality) (2017).
- **International ranking.** In international benchmarking, Sydney Trains ranked 6th of 12 suburban peers (ISBeRG) for trains on time in 2018. That puts it above the ISBeRG average and comparable to CoMET metros, but slightly below the Nova average. Fare recovery was about 40%, against about 70% for peers. Source: TfNSW, [Sydney Trains performance comparison with international benchmarking groups 2018](https://www.transport.nsw.gov.au/system/files/media/documents/2020/sydney-trains-performance-comparison-with-international-benchmarking-groups-2018.pdf).
- **What this means for the scale.** The real network ended up mid-table internationally and roughly best-in-country, so the real-history outcome should land around Solid, Unremarkable to the bottom of Best in Australia. World Class means top of the benchmarking groups. The usual examples are Hong Kong's MTR and the Tokyo operators, which run at about 99% punctuality. **(guess, from general knowledge, not from the sources above)**

## Calibration in the engine

| Input | Real-world value | Game value |
| --- | --- | --- |
| On-time running | 93% (late 2010s Sydney) | reliability score 65 |
| On-time running | 98% | reliability score 90 |
| Trust target | on-time 93%, safety 70 | about 70 |
| Trust target | on-time 98%, safety 90 | about 86 |

Other changes:

- **Systems settle instead of climbing forever.** Network systems now drift toward an equilibrium set by policy. Intensive maintenance holds track around 60; it no longer climbs to 100.
- **Projects add a permanent base.** Completed projects lift a system and also add half of their gain to its permanent equilibrium, representing new assets. Lasting excellence therefore needs a pipeline of capital projects across the whole 23 years, not one good term.
- **Pride lifts morale.** Morale gets a pride bonus when on-time running is above 85%.

## Bot results after recalibration

Here "slice" means February 2003 to March 2007, and "full" means February 2003 to December 2026. The full run currently has content only up to 2007; after that only repeatable events appear.

| Strategy | Slice average | Full average (min to max) |
| --- | --- | --- |
| Cynical (always last option) | 26 | 32 (30-34) |
| Random | 36 | 47 (27-71) |
| Principled (always first option) | 45 | 66 (63-67) |
| Best play (looks ahead 24 months, manages policies and money) | 53 | 74 (66-84) |

With no projects available after 2007, even the best bot tops out in Best in Australia. That is intended. The 2007-2026 content (Epping–Chatswood, Waratahs, ETCS Level 2, Opal, metro, Mariyung and others) has to supply the projects that make 90+ possible.

The tuning target for that content:

| Player | Target score |
| --- | --- |
| Best-play bot | 88 to 93 |
| Principled bot | about 70 |
| Random bot | about 50 |

## Known issue

Full-length bot games hoard cash, reaching $0.7 billion to $1.6 billion, because there is nothing left to buy after 2007. Later content needs big spending choices, and finances may need a cap or a "Treasury claws back idle cash" event.

## After lines, HQ, R&D and stakeholders (v0.3)

| Strategy | Slice average | Full average (min to max) |
| --- | --- | --- |
| Cynical | 31 | 33 (26-44) |
| Random | 40 | 48 (30-71) |
| Principled | 49 | 67 (64-72) |
| Best play | 58 | 93.5 (92-95) |

The slice still has a sensible spread. The full run is now too easy for the best bot: with 20 years and no new crises after 2007, it builds every facility, finishes every research project and holds on-time running at 98%. Turning off facilities, research and line works together brings it back to 75, but turning off any one of them alone barely matters, because each can max out on-time running by itself.

Changes made so far to rein it in: rising facility running costs, line works that stop at a condition of 80, a cap of two station upgrades per line, and a smaller permanent gain from line works.

**Next step (guess):** tune the full run again once 2007-2026 content adds crises and costs. If it is still too easy, the likely levers are a lower on-time ceiling than 98%, smaller facility effects, and a Treasury claw-back of idle cash. For ablation runs: `SIM_SKIP=hq,research,lines npx tsx scripts/simulate.ts full only=best`.

## Elections (after the 2PP rework)

Full-run bot elections, as a sequence for 2003, 2007, 2011, 2015, 2019 and 2023 (C = change of government):

- Principled bot: the real sequence (held, held, change, held, held, change) in 31 of 40 games. The Coalition won 2007 in 4 of 40 games.
- Cynical bot: lost the 2007 election in about half of the games that reached it.
- Best bot: won 2007 in 10 of 12 games. The other 2 are the baseline upset rate (Labor about 52% before rail).

The slice scores barely moved (best 58, principled 49, random 40, cynical 31).

## Management systems (v0.6)

Replacing most A/B/C cards with dials and delegation. Slice scores (`npm run sim`):

| Bot | Before | After |
| --- | --- | --- |
| Best (look-ahead on cards, heuristic plan, bargains for a 70% deal) | 58 | 53 (49-57) |
| Principled (first option, default plan, offers the union's claim) | 49 | 45 |
| Random | 40 | 39 |
| Cynical (last option, holds wages at 3% until a strike drags on) | 31 | 34, sacked in about 24 of 40 |

Cards per slice fell from about 30 to about 16; about 15 routine events are now handled by executives. Measured with `SIM_PERSONAL=1`, delegating everything costs the best bot about 1.5 points against handling every routine card itself with look-ahead.

**Open (guess):** the best bot is a fixed heuristic and ends the slice with $550M+ unspent, so a human using the forecasts should beat it. If playtesting shows the slice is now too hard, the cheapest lever is the recovery-time curve in `otpFromTimetable` (on-time running is the score's steepest term above 80%).
