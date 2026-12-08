# Design: CityRail, On the Right Track

This document covers what the game is, how the rules work, and what comes next. Anything marked **(guess)** is a default chosen in the first build that hasn't been confirmed yet.

## Premise

The player becomes CEO of CityRail on 1 February 2003, the morning after the Waterfall derailment. Seven people are dead and the previous CEO has resigned. Play runs until New Year's Eve 2026. Real events set the scene, and the player's decisions decide what happens next.

Starting stats: **Safety 28, Public Trust 35, Workforce Morale 30, Government Confidence 45**, adjusted by the CEO's traits.

## Modes

- **Realist** (built): real Sydney history, real budgets, and state elections (2003, 2007, 2011, 2015, 2019, 2023) that can change the government, each party with its own platform. The goal is to steer toward a better railway than the real one.
- **Tycoon** (not built yet): video-gamey freedom, such as naming rights, air-rights development, premium services, privatisation and new lines. The government's attitude is fixed rather than election-driven.

## Principles

1. **Deterministic.** Every random roll comes from a seeded generator stored in the save, so the same seed and the same choices give the same game.
2. **Content is data.** Events, tenders, traits and history live in `src/content/`, separate from the rules.
3. **Text-first, 2D only.** The look is a management screen in the style of Motorsport Manager: panels, tables, bars and trend lines. No 3D.
4. **Lasting gains come from the network.** Event choices give one-off shocks, but the headline stats drift toward what the network actually supports.
6. **Manage systems, don't pick letters.** The core loop is setting dials (timetable, maintenance, crews, budget, pay offers, delegation) and watching outcomes emerge, as in Football Manager and Motorsport Manager. Decision cards are kept for the big historic moments.
5. **Hard to max out.** Gains shrink as a stat climbs (a +10 at 28 lands as about +12, at 80 about +4), so World Class takes the whole campaign. This is a response to the Gemini playthroughs, where stats hit 100% within a few years.

## The turn loop

The player is on **the desk**, a single main screen showing:

- the 4 headline stats (exact numbers, trend lines)
- the network panel (hidden systems shown as bands: Critical, Poor, Fair, Good, Excellent)
- the operating plan (timetable, maintenance, workforce and budget dials), each with a live forecast
- active projects
- news, fleet and budget tabs

Pressing **Continue** advances month by month until something needs the player, in the style of Football Manager. Things that stop the clock:

| Interrupt | When |
| --- | --- |
| Event card | Scheduled history, follow-ups from earlier choices, serious incidents, and any routine event in an area you handle personally |
| Tender | An event card with a bids table of real train or signalling models |
| Fiscal audit | Every January: the year in review, the Treasury capital grant, fleet and standards (from the Gem's annual audit) |
| Election | Realist mode, on the real election dates |
| Ending | End of the slice (March 2007) or the campaign (December 2026) |

## Management systems (v0.6)

The month is run from dials, not from A/B/C cards. Each plan screen shows a forecast (next month and once settled) before you press Apply.

| System | Screen | Dials | What emerges |
| --- | --- | --- | --- |
| Timetable | Operations | Peak services (85-115% of 2003), recovery time (0-8%) | On-time running, fares, crowding, crews needed |
| Maintenance plan | Operations | Track & signals budget, fleet budget, weekend trackwork closures | Where track, signalling and fleet settle. Money without closures is partly wasted; closures cost trust |
| Workforce | Workforce | Trainee intake (qualify after about a year), overtime cap, training days | Qualified crews, roster coverage, fatigue, the crew system, morale and safety |
| Programmes and fares | Finances | Safety programme, customer service, fares vs inflation | Safety culture, trust, revenue |
| Bargaining table | Workforce | Pay rise, rostering flexibility, fatigue limits, length of deal | The union's chance of accepting (shown live), strikes if the deadline passes, wage bill, Minister's mood |
| Delegation | Staff | Per area: handle personally, or an executive's standing orders (safety first, keep trains moving, protect the budget, protect our standing, look after our people) | Routine events are decided by the executive and reported in the inbox; outcomes scale with their ability |

Enterprise agreement talks open in June 2004 and again when each deal runs out. A furious union opens a dispute at the same table. Former decision cards that were really management questions (Not Enough Drivers, Enterprise Agreement, A Timetable That Works, Rolling Stoppages) are now briefing memos or negotiations that point at the dials.

## People, inbox and the Board (Football Manager layer)

**Executive team.** There are six roles:

- Chief Operating Officer
- Chief Engineer
- Chief Financial Officer
- Head of Safety
- Industrial Relations Director
- Communications Director

Each executive is a named person with five attributes on a 1-20 scale: three role skills, plus Leadership and Judgement. They also have an age, a salary and a contract.

**How executives affect the game.** Their overall rating quietly shifts the rules:

| Role | What their rating changes |
| --- | --- |
| COO | On-time running |
| Engineer | How often projects slip, and the track and signalling equilibrium |
| CFO | A monthly efficiency figure, and tender prices |
| Head of Safety | The safety drift target, and the chance of serious incidents |
| IR Director | The morale target, and how hard industrial shocks hit |
| Comms Director | The trust target, and how hard media shocks hit |

A vacancy counts as rating 4, which is worse than a poor appointment.

**Hiring and contracts:**

- You start with no Head of Safety.
- The headhunter costs $0.3M and brings back three candidates. Their quality follows your reputation (the average of Trust, Govt Confidence and Board confidence).
- Sacking someone costs up to a year's salary.
- Each contract ends with a renew-or-release decision.
- Attributes change a little each January: younger staff grow, and staff over 60 decline.

**Advice.** On every decision, the executive who owns that area recommends an option. The recommendation is weighted by what they care about. Low Judgement adds deterministic noise, so a weak adviser sometimes gives bad advice.

**Inbox.** Decisions arrive as mail from the relevant executive. Alongside them come:

- six-monthly operations reports from the COO
- project completions and slips from the Engineer
- Board letters
- election news from Comms

**The Board.** Every January the Board sets three objectives: your two weakest areas, plus "no deficit". A year later each objective met adds +9 confidence and each one missed costs -11. Confidence also drifts monthly with Govt Confidence, Trust and Safety. You are sacked if:

- confidence falls below 12 at a review, or
- cash falls below -$150M.

**Screens.** A sidebar leads to Home, Inbox, Staff, Network map, Operations, Fleet, Projects, HQ & R&D, Stakeholders, Finances and Board. The Continue button sits top right, and turns into Respond while a decision is waiting.

## Lines and the network map (Motorsport Manager race view)

The network is split into 12 lines (North Shore, Western, Northern, Inner West, South, Bankstown, Airport & East Hills, Illawarra, Blue Mountains, Central Coast, South Coast, Hunter). Each line has its own track and signalling offset from the network average, a peak load, and a number of extra peak services.

- **Per-line figures.** On-time running is the network figure plus 0.3 per point of the line's track and signalling offset, minus a crowding penalty. Crowding is the line's load times ridership, divided by fleet capacity and by extra services.
- **Ridership** grows 1.5% a year and with Public Trust. Average crowding above 108% of seats drags the Trust target down.
- **Line works:** track renewal, resignalling, extra peak services (needs crews, costs $0.6M a month each, at most 4) and station upgrades (at most 2 per line). Renewal and resignalling stop once a line reaches 80. Only a fifth of a line work's network gain becomes permanent, against half for big projects.
- **The map** is an animated 2D schematic. Trains move along each line, delayed ones stop and glow red, and troubled lines get a red halo. It is cosmetic only and respects reduced motion.

## HQ and R&D (Motorsport Manager HQ)

Six facilities, each with three levels: Network Control Centre (+1.5% on time per level), Training College (crews and morale), Maintenance Depots (fleet condition, smaller zoo fleet penalty), Safety Academy (safety culture grows monthly), Customer Information Centre (+2 Trust target per level) and Engineering Lab (unlocks research tiers, research 15% faster). Levels cost more each time, and running costs are 1x, 3x and 6x the base at levels 1, 2 and 3.

Research runs one project at a time from the lab: smart driver vigilance, predictive maintenance, regenerative braking, fast-dwell double-deck design, in-house ETCS integration, trackside batteries, a battery-hybrid intercity concept and technology licensing. Higher tiers need a bigger lab and earlier research. An innovative Chief Engineer speeds research up.

## Train designer (Motorsport Manager car design)

Instead of buying an off-the-shelf model, you can design your own train and order a fleet of it.

- **Slots.** Body (single-deck, double-deck, wide-vestibule double-deck, aluminium double-deck), traction, bogies and suspension, doors, interior, safety systems and builder. There is also a cosmetic livery.
- **Ratings.** Each part moves four ratings around a baseline of 50 (a Tangara): capacity, reliability, comfort and boarding speed. Parts also change the price a car and the delivery time, and some give a one-off Safety gain.
- **Builders.** Local builders cost more but please the government and the union. The Asian import is cheapest but angers both. A builder outside your existing manufacturer families adds to the zoo fleet penalty.
- **Unlocks.** Better parts need research in the HQ: smart vigilance and camera doors, condition-monitored bogies, AC regenerative traction, wide vestibules, ETCS onboard and battery-hybrid traction. There are two research projects just for the designer: aluminium bodies and steerable bogies. Each in-house part adds two months and some delay risk.
- **Ordering.** Choose 40, 80, 160 or 320 cars, and optionally a class to retire one-for-one. Only one fleet order can be in production at a time. An ordered design is frozen; copy it to make a new version.
- **Effects in service.** Ratings are averaged across the whole fleet by car count, with off-the-shelf classes counting as 50. Capacity eases crowding, reliability raises the fleet condition equilibrium (0.25 per point), comfort raises the Trust target (0.12 per point) and boarding speed adds to on-time running (0.06 per point). Regenerative and hybrid traction save energy every month.

## The Minister, the union and the press

- **The Minister** and **the rail union's State Secretary** are named characters with a trait, a mood from 0 to 100, and a memory of what you did to them. Repeated grievances refresh the memory instead of filling it. The two never share a surname.
- Decisions shift their moods through tags (spending, cuts, union deals, safety first). Minister mood moves Government Confidence and the January capital grant. Union mood moves morale, and a furious union can strike.
- Every three months you can meet each of them: ask the Minister for money, give a private briefing, offer the union a concession or take a hard line.
- **Press conferences** come in March, July and November and after serious incidents. Journalists ask about your three weakest areas. You answer each one confidently (pays off only if the numbers back you), honestly (safe, small gain, can embarrass the Minister) or by deflecting (pleases the Minister, costs Trust).
- A change of government at an election brings a new Minister.

## Elections and party platforms

Based on [research/nsw-elections-and-rail.md](research/nsw-elections-and-rail.md).

- **The vote.** Each election is a two-party-preferred vote for the sitting government: 50 + general mood + time in office + your railway.
  - *General mood* comes from the real result with time in office taken out. It carries over into alt history.
  - *Time in office* costs nothing for four years, then 0.75 points a year, recomputed for whoever actually governs. So if the Coalition wins in 2007, 2011 no longer punishes it for Labor's 16 years.
  - *Your railway* is a weighted mix of Trust, on-time running and Government Confidence over the last 12 months (the last 6 count double), plus fading shocks: a serious incident -1.5, a strike -0.8, a legacy project opening +0.6. It is scaled by how much rail mattered at that election (2003: 0.3, 2015: 1.0) and capped at 3 points.
  - The win chance follows a logistic curve centred on 50%. With a neutral railway the model reproduces the real results: Labor 56% in 2003, 52% in 2007, 36% in 2011.
- **What players see.** The Stakeholders screen shows a live forecast and its breakdown. The election card shows the breakdown and, after a change of government, the new party's platform.
- **Party platforms** [guess, from 2003-2023 NSW history]:
  - Labor: friendlier unions (their mood settles 5 higher); a one-off joint safety charter with the union; fare rises above inflation annoy the Minister; a hard line with the union earns little. Labor brings contracted-out maintenance back in house, at a cost of $20M.
  - Coalition: a 15% bigger capital grant from asset sales; less friendly unions (their mood settles 5 lower); the Minister loves a hard line and dislikes concessions; you can contract out track maintenance, which saves $4M a month but costs 3 points of track condition and makes the union furious.
- **Briefing the Opposition** annoys the Minister and costs Government Confidence. If the Opposition then wins, their Minister starts on your side.

## Rules (src/engine)

### Hidden systems (0-100)

Each month every system moves 2% of the way (3% for crews) toward an equilibrium:

| System | Start | Equilibrium |
| --- | --- | --- |
| Signalling | 40 | 38 |
| Signalling (plan) | | plus half the track maintenance effect |
| Track | 50 | 48 at $30M a month with 2 weekend closures; a concave curve in effective spend (budget × closure efficiency) |
| Fleet | 45 | 56, minus up to 30 as the fleet ages past 30 years, plus a concave curve in fleet budget (old fleets need more) |
| Crews | 55 | 55 + 220 × (roster coverage − 1.045), where coverage = crews on the roster with overtime ÷ crews the timetable needs |
| Safety culture | 15 | no drift; slips when Morale is below 30; training days and the safety programme build it |

A completed project raises a system. Half of that gain is also added permanently to the system's equilibrium (new assets). Anything above the equilibrium slowly wears back down, so excellence needs continuous renewal.

### On-time running

70 + weighted gaps of the systems from 50, plus the timetable (recovery time adds up to about +6; each extra % of services costs about 0.3, more on weak signalling), +4 after Clearways. Clamped to 40-98.

### Drift

Each month every headline stat moves 5% of the way toward a target:

- Safety: culture, signalling, track and fleet.
- Trust: 20 + 1.5 × (on-time − 75) + 0.35 × safety, adjusted for services, slow timetables, weekend closures, fares, customer service and strikes.
- Morale: fatigue, roster coverage, training, fleet upkeep, crew shortage, culture, and pride when on-time running is above 85%.
- Govt Confidence: trust, safety, the government's rail attitude, and a heavy penalty for being in deficit.

### Money ($M a month)

The month's balance is:

> fares + subsidy (118) − staff (90 plus crews, trainees, overtime and wage deals) − maintenance (plan, $45M by default) − programmes (plan, $5M by default) − zoo-fleet penalty − projects

- Fares depend on on-time running, trust, services run and fares vs inflation.
- The zoo-fleet penalty is $1.5M for each manufacturer family beyond two.
- Every January Treasury adds a capital grant of 15 + 0.9 × Govt + 0.4 × rail attitude.

### Projects

Projects bill monthly, can slip a month at a time (each slip costs another month), and apply their effects on completion. Some carry legacy points toward the final score, capped at +10.

### Incidents

Each month there are seeded rolls:

- a serious incident, more likely as Safety falls and fatigue rises
- a minor meltdown, more likely as on-time running falls
- otherwise a pool event

### Traits

There's one Background (Railway Engineer, Treasury Mandarin, Former Union Organiser, Overseas Operator, Political Staffer) and one Character (Straight Shooter, Dealmaker, Perfectionist, Showman, Steady Hand). Traits:

- adjust the starting stats
- multiply gains for some stats
- discount or inflate costs by tag (for example `signalling`, `import`, `negotiation`)
- boost choices with a tag (for example `transparency`)
- soften shocks
- unlock some choices

### Score

| Component | Weight |
| --- | --- |
| Safety | 28% |
| Trust | 22% |
| Reliability: (OTP − 80) × 5, so 93% on time scores 65 | 15% |
| Morale | 12% |
| Govt Confidence | 11% |
| Finances | 6% |
| Network condition | 6% |

Legacy points are added on top. The tiers are:

| Tier | Score |
| --- | --- |
| World Class | 90+ |
| Best in Australia | 75-89 |
| Solid, Unremarkable | 60-74 |
| Managed Decline | 40-59 |
| Cautionary Tale | under 40 |

The starting position scores about 34.

## Content in the current slice (Feb 2003 to Mar 2007)

- **Scheduled:**
  - Waterfall day one
  - deadman pedal
  - March 2003 election
  - Special Commission
  - Parramatta Rail Link truncation
  - driver shortage
  - OSCAR tender
  - Millennium train faults
  - RailCorp formation
  - interim report
  - Hunter railcar tender
  - enterprise agreement
  - Rail Clearways
  - final report
  - train protection tender (Westinghouse, Siemens ETCS L1, Alstom ETCS L2)
  - reliability timetable
  - ten-year expansion plan
  - Tcard smartcard
  - S set replacement tender (Waratah PPP)
  - March 2007 election
- **Follow-ups:** strike, Parramatta link decision, M sets return, smartcard again, train protection again, cover-up leak.
- **Pool:** heatwave, graffiti, ministerial photo op, tabloid front page, whistleblower, overtime, Treasury savings, Premier's funding offer, joint safety committees, consultants, marginal seats, staff assaults, fare evasion, signal box fire.
- **Incidents:** signal failure, wires down, breakdown on the bridge, SPAD near miss, derailment.

Politicians are named by office ("the Minister", "the Premier"), not as real people **(guess)**, so the alt-history can drift freely.

## Balance

See [BALANCE.md](BALANCE.md) for the research and bot results.

In summary: real history lands around Solid, Unremarkable; good play reaches Best in Australia; World Class is possible only with near-perfect play across all 23 years.

## Roadmap

1. Play-test the slice and tune numbers. Train classes can already be renamed in the Fleet tab.
2. Extend Realist content to 2026, including:
   - the Epping–Chatswood line (2009)
   - the Sydney Trains / NSW TrainLink split (2013)
   - Opal
   - the 2011 change of government
   - the North West Metro (2019)
   - the COVID ridership collapse
   - the 2022 network shutdown
   - the Mariyung intercity fleet
   - Sydney Metro City and Southwest
3. Tycoon mode: commercial actions, new-line builder, a fixed government attitude.
4. More tenders with real models over time (Waratah Series 2, Mariyung, Alstom Metropolis, ETCS Level 2).
5. Train designer follow-ups: let real-history tenders (OSCAR, Waratah) offer "design your own" as an option, and add more parts as later research arrives.
6. Deeper CEO traits: starting goodwill and specialist unlocks, from the original overview.
