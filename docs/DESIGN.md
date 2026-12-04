# Design: CityRail, On the Right Track

This document covers what the game is, how the rules work, and what comes next. Anything marked **(guess)** is a default chosen in the first build that hasn't been confirmed yet.

## Premise

The player becomes CEO of CityRail on 1 February 2003, the morning after the Waterfall derailment. Seven people are dead and the previous CEO has resigned. Play runs until New Year's Eve 2026. Real events set the scene, and the player's decisions decide what happens next.

Starting stats: **Safety 28, Public Trust 35, Workforce Morale 30, Government Confidence 45**, adjusted by the CEO's traits.

## Modes

- **Realist** (built): real Sydney history, real budgets, and state elections (2003, 2007, 2011, 2015, 2019, 2023) that can change the government. The goal is to steer toward a better railway than the real one.
- **Tycoon** (not built yet): video-gamey freedom, such as naming rights, air-rights development, premium services, privatisation and new lines. The government's attitude is fixed rather than election-driven.

## Principles

1. **Deterministic.** Every random roll comes from a seeded generator stored in the save, so the same seed and the same choices give the same game.
2. **Content is data.** Events, tenders, traits and history live in `src/content/`, separate from the rules.
3. **Text-first, 2D only.** The look is a management screen in the style of Motorsport Manager: panels, tables, bars and trend lines. No 3D.
4. **Lasting gains come from the network.** Event choices give one-off shocks, but the headline stats drift toward what the network actually supports.
5. **Hard to max out.** Gains shrink as a stat climbs (a +10 at 28 lands as about +12, at 80 about +4), so World Class takes the whole campaign. This is a response to the Gemini playthroughs, where stats hit 100% within a few years.

## The turn loop

The player is on **the desk**, a single main screen showing:

- the 4 headline stats (exact numbers, trend lines)
- the network panel (hidden systems shown as bands: Critical, Poor, Fair, Good, Excellent)
- standing policies
- active projects
- news, fleet and budget tabs

Pressing **Continue** advances month by month until something needs the player, in the style of Football Manager. Things that stop the clock:

| Interrupt | When |
| --- | --- |
| Event card | Scheduled history, follow-ups from earlier choices, conditional pool events, random incidents |
| Tender | An event card with a bids table of real train or signalling models |
| Fiscal audit | Every January: the year in review, the Treasury capital grant, fleet and standards (from the Gem's annual audit) |
| Election | Realist mode, on the real election dates |
| Ending | End of the slice (March 2007) or the campaign (December 2026) |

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

**Screens.** A sidebar leads to Home, Inbox, Staff, Network, Fleet, Projects, Finances and Board. The Continue button sits top right, and turns into Respond while a decision is waiting.

## Rules (src/engine)

### Hidden systems (0-100)

Each month every system moves 2% of the way (3% for crews) toward an equilibrium:

| System | Start | Equilibrium |
| --- | --- | --- |
| Signalling | 40 | 38 |
| Track | 50 | 36 / 48 / 60 under lean, standard and intensive maintenance |
| Fleet | 45 | 56, minus up to 30 as the fleet ages past 30 years, ±7 for maintenance |
| Crews | 55 | 35 / 55 / 72 under freeze, steady and expand recruitment |
| Safety culture | 15 | no drift; slips when Morale is below 30 |

A completed project raises a system. Half of that gain is also added permanently to the system's equilibrium (new assets). Anything above the equilibrium slowly wears back down, so excellence needs continuous renewal.

### On-time running

70 + weighted gaps of the systems from 50, +6 with the reliability timetable, +4 after Clearways. Clamped to 40-98.

### Drift

Each month every headline stat moves 5% of the way toward a target:

- Safety: culture, signalling, track and fleet.
- Trust: 20 + 1.5 × (on-time − 75) + 0.35 × safety, adjusted for fare policy.
- Morale: recruitment, maintenance, crew shortage, culture, and pride when on-time running is above 85%.
- Govt Confidence: trust, safety, the government's rail attitude, and a heavy penalty for being in deficit.

### Money ($M a month)

The month's balance is:

> fares + subsidy (118) − staff (95 plus overtime) − maintenance (45) − zoo-fleet penalty − projects

- Fares depend on on-time running, trust and fare policy.
- The zoo-fleet penalty is $1.5M for each manufacturer family beyond two.
- Every January Treasury adds a capital grant of 15 + 0.9 × Govt + 0.4 × rail attitude.

### Projects

Projects bill monthly, can slip a month at a time (each slip costs another month), and apply their effects on completion. Some carry legacy points toward the final score, capped at +10.

### Incidents

Each month there are seeded rolls:

- a serious incident, more likely as Safety falls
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
5. A simple 2D network map that shows line condition and projects.
6. Deeper CEO traits: starting goodwill and specialist unlocks, from the original overview.
