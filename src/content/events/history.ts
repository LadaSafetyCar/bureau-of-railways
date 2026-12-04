// Scheduled events anchored to real history, February 2003 to March 2007.
// The setup is real; what happens next depends on the player.
import { d } from "../../engine/dates";
import type { GameEvent } from "../../engine/types";

export const HISTORY_EVENTS: GameEvent[] = [
  {
    id: "day_one",
    manual: true,
    title: "The Morning After",
    category: "crisis",
    body: (s) =>
      `1 February 2003. Yesterday morning an outbound Tangara left the rails at speed south of Waterfall station. ` +
      `Seven people are dead, the driver among them. Your predecessor resigned overnight, and the Minister's office ` +
      `has rung four times before 7am.\n\nThe press pack is camped outside head office. Investigators already suspect ` +
      `the driver collapsed at the controls and the train simply kept going.\n\n${s.ceo.name}, what is your first public act as CEO?`,
    choices: [
      {
        label: "Go to Waterfall and apologise without reservation",
        detail: "Own it in front of the cameras. The Minister would rather you didn't.",
        tags: ["transparency"],
        effects: { trust: 8, govt: -3, morale: 2, culture: 3 },
        outcome: "The footage of you at the crash site leads every bulletin. Families notice; so does the Premier's office.",
      },
      {
        label: "Say nothing until the inquiry reports",
        detail: "The lawyers' choice. Safe with government, cold with the public.",
        tags: ["politics"],
        effects: { govt: 4, trust: -5 },
        outcome: "\"No comment\" plays badly on the evening news, but Macquarie Street is relieved.",
      },
      {
        label: "Stop the network for a 24-hour safety stand-down",
        detail: "Every train inspected before it runs again. Costly and chaotic.",
        tags: ["safety"],
        effects: { safety: 4, culture: 6, trust: 2, govt: -4, cash: -8 },
        outcome: "Sydney walks to work for a day. The crews see a CEO who means it.",
      },
    ],
  },
  {
    id: "deadman",
    date: d(2003, 2),
    title: "The Deadman Pedal",
    category: "safety",
    body:
      "Investigators have a finding. The Tangara's driver vigilance pedal, the 'deadman', can stay held down by the " +
      "weight of an incapacitated driver's legs. The train that crashed had no other way to know its driver was gone.\n\n" +
      "Nearly 450 Tangara cars carry the same pedal.",
    engineeringNote: "A proper fix is a timed vigilance system that needs an active response from the driver, retrofitted cab by cab.",
    choices: [
      {
        label: "Pull Tangaras from service until each one is fixed",
        detail: "Weeks of cancellations, but nobody rides an unfixed cab.",
        tags: ["safety"],
        effects: { safety: 8, culture: 4, trust: -6, govt: -5, cash: -15 },
        project: {
          id: "tangara_vigilance_fast", name: "Tangara vigilance retrofit (emergency)", tags: ["safety"],
          months: 4, totalCost: 12, delayRisk: 0.05,
          onComplete: { safety: 3, fleet: 2, trust: 3 },
        },
        outcome: "Platforms overflow and the tabloids rage, but the fleet is fixed in months, not years.",
      },
      {
        label: "Keep running, add a second person in every cab, retrofit over a year",
        detail: "Guards double up as observers. Overtime bill and grumbling crews.",
        tags: ["safety", "industrial"],
        effects: { safety: 4, morale: -3, cash: -6 },
        project: {
          id: "tangara_vigilance", name: "Tangara vigilance retrofit", tags: ["safety"],
          months: 10, totalCost: 20, delayRisk: 0.06,
          onComplete: { safety: 4, fleet: 2 },
        },
      },
      {
        label: "Issue an operating notice and wait for the inquiry",
        detail: "Cheapest today. Hard to defend tomorrow.",
        tags: ["politics"],
        effects: { safety: -3, culture: -4, govt: 2, flags: { ignoredDeadman: true } },
        outcome: "The notice goes out. Drivers' wives start calling talkback radio.",
      },
    ],
  },
  {
    id: "inquiry",
    date: d(2003, 4),
    title: "The Special Commission Opens",
    category: "politics",
    body:
      "A Special Commission of Inquiry into the Waterfall crash has opened hearings. Counsel assisting wants rosters, " +
      "medical files, maintenance logs and every internal safety audit from the last decade, including the embarrassing ones.",
    choices: [
      {
        label: "Open the archives. Everything, including the embarrassing audits",
        tags: ["transparency", "safety"],
        effects: { trust: 5, culture: 7, govt: -4, flags: { inquiryCooperated: true } },
        outcome: "Old audits that warned about vigilance systems make headlines. The Commission notes your candour.",
      },
      {
        label: "Cooperate through a large legal team",
        detail: "Answer what is asked, nothing more.",
        tags: ["politics"],
        effects: { cash: -6, govt: 3, trust: -4, culture: -3 },
      },
    ],
  },
  {
    id: "prl_truncation",
    date: d(2003, 5),
    title: "Half a Railway",
    category: "politics",
    modes: ["realist"],
    body:
      "The Parramatta Rail Link was meant to run from Parramatta to Chatswood. Cabinet has shelved the western half: " +
      "only Epping to Chatswood will be built. Western Sydney councils are furious and want CityRail to say publicly " +
      "that the full line matters.",
    choices: [
      {
        label: "Lobby Cabinet to restore Epping to Parramatta",
        detail: "You will spend political capital now. Cabinet decides in about a year.",
        tags: ["politics"],
        effects: { govt: -6, trust: 3, flags: { lobbiedPRL: true } },
        followUp: { eventId: "prl_decision", inMonths: 12 },
        outcome: "The Treasurer's office calls you 'an operator, not a planner'. Western Sydney papers call you a hero.",
      },
      {
        label: "Accept the decision and focus on running the trains",
        tags: ["politics"],
        effects: { govt: 3, trust: -1 },
      },
    ],
  },
  {
    id: "prl_decision",
    manual: true,
    title: "Cabinet Decides: Epping to Parramatta",
    category: "politics",
    body: (s) =>
      s.stats.govt >= 50
        ? "Your lobbying worked. Cabinet will fund Epping to Parramatta if CityRail commits to running it, but the " +
          "capital comes in yearly tranches and the overruns are yours to explain."
        : "Cabinet has looked at your case and said no. The Treasurer says the money is not there while CityRail " +
          "cannot run the network it already has. You can let it go, or keep fighting in public.",
    choices: [
      {
        label: "Accept the funding and start the Epping to Parramatta works",
        available: (s) => s.stats.govt >= 50,
        lockedReason: "Needs Government Confidence of 50 or more.",
        tags: ["politics", "modernise"],
        effects: { cash: 520, govt: 2, trust: 4 },
        project: {
          id: "prl_west", name: "Epping to Parramatta rail link", tags: ["project"],
          months: 66, totalCost: 900, delayRisk: 0.1, legacy: 4,
          onComplete: { trust: 8, govt: 4, track: 3, news: { text: "Trains run from Parramatta to Chatswood at last.", tone: "good" } },
        },
      },
      {
        label: "Let it go quietly",
        effects: { govt: 2 },
      },
      {
        label: "Keep fighting in public",
        tags: ["politics"],
        effects: { govt: -5, trust: 3, railAttitude: -5 },
      },
    ],
  },
  {
    id: "driver_shortage",
    date: d(2003, 7),
    title: "Not Enough Drivers",
    category: "industrial",
    body:
      "Forty services cancelled this week, and the numbers are getting worse. Years of under-recruiting have caught up: " +
      "rosters only work because drivers are on constant overtime, and the union is warning about fatigue.",
    choices: [
      {
        label: "Crash training program",
        detail: "Crews rise steadily over a year.",
        effects: { morale: 2 },
        project: {
          id: "driver_training", name: "Driver training surge", tags: ["industrial"],
          months: 12, totalCost: 36, delayRisk: 0.04,
          onComplete: { crew: 15, morale: 4, trust: 2 },
        },
      },
      {
        label: "Pay more overtime and hope",
        effects: { morale: -5, crew: 3, cash: -10 },
      },
      {
        label: "Cut the timetable to match the crews you have",
        detail: "Fewer trains, fewer surprises.",
        effects: { trust: -6, crew: 8, govt: -2, flags: { cutTimetable: true } },
      },
    ],
  },
  {
    id: "oscar_tender",
    date: d(2003, 9),
    title: "Tender: Outer Suburban Cars",
    category: "tender",
    body:
      "The Central Coast and Blue Mountains commuters ride in 1970s V sets and borrowed Tangaras. The Board wants a " +
      "dedicated outer suburban double-deck fleet of around 160 cars. Three bids are on the table.",
    bids: [
      { model: "Outer Suburban Tangara (H set)", maker: "United Goninan", pros: ["Built on the Tangara platform you already maintain", "Local jobs"], cons: ["Ageing design", "Modest comfort upgrade"] },
      { model: "Millennium-derived intercity", maker: "EDi Rail", pros: ["Cheapest bid", "Same family as the M sets"], cons: ["The Millennium train is having teething problems", "High delivery risk"] },
      { model: "TER 2N NG, adapted for 1500 V DC", maker: "Alstom", pros: ["Modern European double-decker", "Best ride and reliability"], cons: ["A new manufacturer family (zoo fleet)", "Must be modified to Sydney's loading gauge"] },
    ],
    engineeringNote: "Sydney's double-deck loading gauge and 1500 V DC overhead limit what can be bought off the shelf. Any import needs re-engineering.",
    choices: [
      {
        label: "Award to United Goninan (H set)",
        tags: ["tender"],
        project: {
          id: "oscar_h", name: "H set outer suburban fleet", tags: ["tender"], months: 48, totalCost: 360, delayRisk: 0.06, legacy: 2,
          onComplete: { fleet: 10, trust: 3, addFleet: [{ id: "H", name: "H sets (OSCAR)", family: "Goninan Tangara", cars: 160, builtYear: 2007, role: "Outer suburban" }], retireFleet: [{ id: "V", cars: 40 }] },
        },
      },
      {
        label: "Award to EDi Rail",
        tags: ["tender"],
        project: {
          id: "oscar_edi", name: "Millennium intercity fleet", tags: ["tender"], months: 48, totalCost: 330, delayRisk: 0.12, legacy: 2,
          onComplete: { fleet: 8, trust: 2, addFleet: [{ id: "MI", name: "Millennium intercity sets", family: "EDi Rail Millennium", cars: 160, builtYear: 2007, role: "Outer suburban" }], retireFleet: [{ id: "V", cars: 40 }] },
        },
      },
      {
        label: "Award to Alstom",
        tags: ["tender", "import", "modernise"],
        effects: { morale: -2, govt: -2 },
        project: {
          id: "oscar_alstom", name: "Alstom double-deck fleet", tags: ["tender", "import"], months: 54, totalCost: 420, delayRisk: 0.1, legacy: 3,
          onComplete: { fleet: 14, trust: 5, addFleet: [{ id: "AL", name: "Alstom TER 2N NG (Sydney)", family: "Alstom", cars: 160, builtYear: 2008, role: "Outer suburban" }], retireFleet: [{ id: "V", cars: 40 }] },
        },
      },
      {
        label: "Don't buy. Refurbish the V sets instead",
        project: {
          id: "v_refurb", name: "V set refurbishment", tags: ["project"], months: 18, totalCost: 60, delayRisk: 0.04,
          onComplete: { fleet: 4, trust: 1 },
        },
      },
    ],
  },
  {
    id: "millennium_faults",
    date: d(2003, 11),
    title: "Millennium Train Faults",
    category: "operations",
    body:
      "The new Millennium trains are failing in service: door faults, software resets, brake alarms. Each failure " +
      "blocks a line in the peak. EDi Rail says fixes are coming. Your engineers say 'coming' has been the answer for a year.",
    choices: [
      {
        label: "Withdraw the M sets until EDi proves the fixes",
        effects: { fleet: -3, trust: -3, safety: 2, flags: { mWithdrawn: true } },
        followUp: { eventId: "millennium_return", inMonths: 5 },
      },
      {
        label: "Keep them running with engineers riding along",
        effects: { safety: -2, trust: -2, cash: -4 },
      },
      {
        label: "Invoke the contract penalties and make EDi pay for the fixes",
        tags: ["negotiation"],
        effects: { cash: 15, govt: 2, fleet: 2, morale: 1 },
        outcome: "EDi's lawyers grumble, then pay. The fixes arrive faster than anyone expected.",
      },
    ],
  },
  {
    id: "millennium_return",
    manual: true,
    title: "The M Sets Come Back",
    category: "operations",
    body: "EDi Rail has rewritten the door and brake software and replaced the worst components. The M sets are ready to return.",
    choices: [
      { label: "Return them to service", effects: { fleet: 5, trust: 3, flags: { mWithdrawn: false } } },
    ],
  },
  {
    id: "railcorp",
    date: d(2004, 1),
    title: "RailCorp Is Born",
    category: "politics",
    body:
      "From today CityRail operates under RailCorp, a new state-owned corporation that merges the old State Rail " +
      "Authority with the metropolitan track owner. For the first time, trains and track answer to one boss: you. " +
      "How do you shape it?",
    choices: [
      {
        label: "One integrated safety management system, top to bottom",
        detail: "Painful restructure. Safety culture rises sharply.",
        tags: ["safety"],
        effects: { culture: 8, morale: -3, cash: -10, safety: 2 },
      },
      {
        label: "Keep the old divisions largely intact",
        detail: "Less disruption, fewer gains.",
        effects: { morale: 2, culture: 1 },
      },
      {
        label: "Slash head office to free up money",
        tags: ["finance"],
        effects: { cash: 25, morale: -8, govt: 4, culture: -2 },
      },
    ],
  },
  {
    id: "interim_report",
    date: d(2004, 2),
    title: "The Interim Report",
    category: "safety",
    body: (s) =>
      "The Special Commission's interim report is out. It is blunt: safety was treated as paperwork, not practice. " +
      (s.flags.inquiryCooperated ? "It does note that current management cooperated fully." : "It criticises the organisation's defensive stance at the hearings.") +
      (s.flags.ignoredDeadman ? " It also asks why the deadman pedal was never fixed." : "") +
      "\n\nA new independent regulator is watching how you respond.",
    choices: [
      {
        label: "Publish an action plan with dates and report against it monthly",
        tags: ["transparency", "safety"],
        effects: { trust: 4, culture: 5, govt: -1, cash: -5 },
      },
      {
        label: "Accept the findings and quietly get on with it",
        effects: { culture: 3, govt: 2 },
      },
      {
        label: "Contest the findings that blame management",
        tags: ["politics"],
        effects: { trust: -6, culture: -4, govt: -3, morale: 2 },
      },
    ],
  },
  {
    id: "hunter_railcars",
    date: d(2004, 4),
    title: "Tender: Hunter Railcars",
    category: "tender",
    body:
      "Newcastle's diesel railcars date from the 1960s. Breakdowns strand Hunter commuters weekly, and local MPs hold " +
      "marginal seats. A small order of around 14 cars is needed.",
    bids: [
      { model: "Hunter railcar (Endeavour-derived)", maker: "United Goninan", pros: ["Shares parts with the Endeavour fleet", "Built in the Hunter"], cons: ["Unremarkable design"] },
      { model: "Desiro diesel multiple unit", maker: "Siemens", pros: ["Modern and efficient"], cons: ["New manufacturer family", "Imported parts"] },
    ],
    choices: [
      {
        label: "Award to United Goninan",
        tags: ["tender"],
        effects: { govt: 2 },
        project: {
          id: "hunter_ugl", name: "Hunter railcars", tags: ["tender"], months: 30, totalCost: 60, delayRisk: 0.05, legacy: 1,
          onComplete: { trust: 2, fleet: 2, addFleet: [{ id: "HUN", name: "Hunter railcars", family: "ABB diesel", cars: 14, builtYear: 2006, role: "Regional diesel" }] },
        },
      },
      {
        label: "Award to Siemens",
        tags: ["tender", "import"],
        project: {
          id: "hunter_siemens", name: "Hunter Desiro railcars", tags: ["tender", "import"], months: 30, totalCost: 70, delayRisk: 0.06, legacy: 1,
          onComplete: { trust: 3, fleet: 3, addFleet: [{ id: "DES", name: "Siemens Desiro DMU", family: "Siemens", cars: 14, builtYear: 2006, role: "Regional diesel" }] },
        },
      },
      {
        label: "Keep the old railcars going",
        effects: { fleet: -2, safety: -1, govt: -2 },
      },
    ],
  },
  {
    id: "eba_2004",
    date: d(2004, 7),
    title: "Enterprise Agreement",
    category: "industrial",
    body: (s) =>
      "The rail unions have tabled their claim for the new enterprise agreement: a solid pay rise and hard limits on " +
      "driver hours. Treasury's wages policy says 3% and not a cent more." +
      (s.stats.morale < 30 ? "\n\nMorale is low, and the union delegates are spoiling for a fight." : ""),
    choices: [
      {
        label: "Generous deal: pay rise and fatigue limits",
        detail: "Adds $2M a month to wages. Treasury will be unhappy.",
        tags: ["negotiation"],
        effects: { morale: 10, govt: -4, flags: { wageDeal: 2 } },
      },
      {
        label: "Productivity deal: pay rise in exchange for flexible rostering",
        detail: "Adds $1M a month. Takes skill to land.",
        tags: ["negotiation"],
        effects: { morale: 4, crew: 5, govt: 1, flags: { wageDeal: 1 } },
      },
      {
        label: "Hold the line at 3%",
        tags: ["politics"],
        effects: { govt: 5, morale: -8 },
        followUp: { eventId: "strike", inMonths: 2 },
      },
    ],
  },
  {
    id: "clearways",
    date: d(2004, 10),
    title: "Rail Clearways",
    category: "politics",
    modes: ["realist"],
    body:
      "The government is ready to announce Rail Clearways: around $1.5 billion over years to untangle the network with " +
      "new turnbacks, passing loops and duplicated sections, so one failure stops cascading across every line. The first " +
      "stage needs CityRail to commit its own money and accept years of weekend trackwork.",
    choices: [
      {
        label: "Commit fully to the first stage",
        detail: "Treasury puts in $240M; the project costs $300M over 3 years.",
        tags: ["modernise"],
        effects: { cash: 240, govt: 4, railAttitude: 5 },
        project: {
          id: "clearways_1", name: "Rail Clearways stage 1", tags: ["project"], months: 36, totalCost: 300, delayRisk: 0.07, legacy: 3,
          onComplete: { track: 10, signalling: 5, flags: { clearways: true } },
        },
      },
      {
        label: "Take a smaller package: the worst junctions only",
        effects: { cash: 80, govt: 1 },
        project: {
          id: "clearways_lite", name: "Junction fixes", tags: ["project"], months: 18, totalCost: 100, delayRisk: 0.05, legacy: 1,
          onComplete: { track: 5, signalling: 2 },
        },
      },
      {
        label: "Decline. The network can't take years of trackwork right now",
        effects: { govt: -6, railAttitude: -5 },
      },
    ],
  },
  {
    id: "final_report",
    date: d(2005, 1),
    title: "The Final Report",
    category: "safety",
    body:
      "The Special Commission's final report runs to hundreds of pages and over a hundred recommendations: medical " +
      "standards for drivers, proper vigilance systems, a real safety management system, and automatic train " +
      "protection so a red signal or a collapsed driver can never again mean a runaway train.",
    choices: [
      {
        label: "Implement every recommendation, publicly tracked",
        detail: "$40M of immediate work.",
        tags: ["safety", "transparency"],
        effects: { culture: 10, safety: 4, trust: 3, cash: -40, flags: { allRecommendations: true } },
      },
      {
        label: "Implement the cheap and quick ones now, the rest over time",
        effects: { culture: 4, safety: 2, cash: -12 },
      },
    ],
  },
  {
    id: "atp_tender",
    date: d(2005, 4),
    title: "Tender: Train Protection",
    category: "tender",
    body:
      "Waterfall made one thing clear: Sydney needs automatic train protection, a system that stops a train that passes " +
      "a red signal or overspeeds, whatever the driver does. The industry has answered your request for proposals.",
    bids: [
      { model: "Intermittent train protection (TPWS-style)", maker: "Westinghouse Rail Systems", pros: ["Cheap and quick", "Minimal disruption"], cons: ["Only stops trains at signals", "No capacity benefit", "Proprietary lock-in"] },
      { model: "ETCS Level 1 (Trainguard 100)", maker: "Siemens", pros: ["European standard", "Full overspeed protection"], cons: ["Every class needs onboard kit", "Integration work on old fleets"] },
      { model: "ETCS Level 2 with GSM-R radio", maker: "Alstom", pros: ["Continuous supervision", "Unlocks future capacity"], cons: ["Very expensive", "High delivery risk", "Union concern over automation"] },
    ],
    engineeringNote: "Fitting onboard equipment to 1970s S sets is a poor investment if they are retired soon. Old fleets make every option slower.",
    choices: [
      {
        label: "Award A: Westinghouse intermittent protection",
        tags: ["tender", "signalling"],
        project: {
          id: "atp_tpws", name: "Intermittent train protection", tags: ["signalling"], months: 24, totalCost: 120, delayRisk: 0.05, legacy: 1,
          onComplete: { signalling: 6, safety: 5, culture: 2, flags: { atp: "basic" } },
        },
      },
      {
        label: "Award B: Siemens ETCS Level 1",
        tags: ["tender", "signalling", "modernise"],
        project: {
          id: "atp_etcs1", name: "ETCS Level 1 rollout", tags: ["signalling"], months: 42, totalCost: 280, delayRisk: 0.08, legacy: 3,
          onComplete: { signalling: 14, safety: 9, culture: 3, flags: { atp: "etcs1" } },
        },
      },
      {
        label: "Award C: Alstom ETCS Level 2",
        tags: ["tender", "signalling", "modernise", "import"],
        effects: { morale: -3 },
        project: {
          id: "atp_etcs2", name: "ETCS Level 2 and GSM-R", tags: ["signalling", "import"], months: 60, totalCost: 520, delayRisk: 0.12, legacy: 5,
          onComplete: { signalling: 25, safety: 12, culture: 3, flags: { atp: "etcs2" } },
        },
      },
      {
        label: "Defer the decision",
        effects: { govt: -3, culture: -3 },
        followUp: { eventId: "atp_tender_again", inMonths: 12 },
      },
    ],
  },
  {
    id: "timetable_2005",
    date: d(2005, 6),
    title: "A Timetable That Works",
    category: "operations",
    body: (s) =>
      `On-time running is ${Math.round(70 + (s.systems.signalling - 50) * 0.25)}-ish on a good week. Planners have ` +
      "drafted a new timetable for September. The honest version runs slightly fewer trains with more recovery time, " +
      "so one late train no longer ruins a line.",
    choices: [
      {
        label: "Adopt the reliability timetable",
        detail: "Fewer trains, far fewer delays. Commuters will complain first, then notice.",
        effects: { trust: -4, morale: 3, flags: { reliabilityTimetable: true } },
      },
      {
        label: "Keep the current timetable",
        effects: { morale: -1 },
      },
      {
        label: "Run more trains, not fewer",
        detail: "Popular now. The network may not cope.",
        effects: { trust: 3, govt: 2, track: -3, signalling: -3, crew: -5 },
      },
    ],
  },
  {
    id: "expansion_plan",
    date: d(2005, 8),
    title: "The Ten-Year Rail Plan",
    category: "politics",
    modes: ["realist"],
    body:
      "Cabinet is drafting a big-ticket expansion plan: a North West rail link, a South West rail link, and a second " +
      "harbour crossing through the CBD. The Premier's office asks what CityRail wants the North West to be.",
    choices: [
      {
        label: "Heavy rail, fully part of the CityRail network",
        tags: ["politics"],
        effects: { govt: 4, morale: 3, railAttitude: 5, flags: { northWest: "heavy" } },
      },
      {
        label: "A separate rapid-transit metro, built to a new standard",
        detail: "Visionary, but the unions will read it as automation.",
        tags: ["modernise"],
        effects: { trust: 2, govt: -2, morale: -5, flags: { northWest: "metro" } },
      },
      {
        label: "Fix the existing network first; push back on expansion",
        effects: { govt: -4, safety: 1, flags: { northWest: "deferred" } },
      },
    ],
  },
  {
    id: "tcard",
    date: d(2005, 10),
    title: "The Smartcard That Never Was",
    category: "finance",
    body:
      "The Tcard smartcard contract signed years ago is still not working. Trials keep failing, the consortium wants " +
      "more money and more time, and every month of delay is another month of paper tickets and fare evasion.",
    choices: [
      {
        label: "Terminate the contract and sue",
        tags: ["finance"],
        effects: { govt: -2, trust: 2, cash: -5 },
      },
      {
        label: "Give the consortium another year and more money",
        effects: { cash: -15 },
        followUp: { eventId: "tcard_again", inMonths: 12 },
      },
      {
        label: "Buy a proven overseas smartcard system",
        detail: "Works on day one, if it works anywhere.",
        tags: ["import", "modernise"],
        project: {
          id: "smartcard", name: "Smartcard ticketing", tags: ["import"], months: 36, totalCost: 200, delayRisk: 0.08, legacy: 2,
          onComplete: { trust: 6, cash: 0, flags: { smartcard: true }, news: { text: "Smartcards go live across the network.", tone: "good" } },
        },
      },
    ],
  },
  {
    id: "waratah_tender",
    date: d(2006, 9),
    title: "Tender: Replacing the S Sets",
    category: "tender",
    body:
      "The S sets are over thirty years old, without air-conditioning, and they break down more every summer. The " +
      "Board wants 600-plus new double-deck cars. Treasury will not hand over the capital, but there is a " +
      "public-private partnership on offer.",
    bids: [
      { model: "Waratah (A set) via 30-year PPP", maker: "Reliance Rail consortium (Downer EDi)", pros: ["No upfront capital", "626 new air-conditioned cars"], cons: ["Availability payments for decades", "Consortium has never built this type before", "High delay risk"] },
      { model: "Tangara-family double-decker, bought outright", maker: "United Goninan", pros: ["Proven platform", "Harmony with Tangara and OSCAR"], cons: ["Needs about $1.2B of government capital"] },
      { model: "S set life extension", maker: "In-house", pros: ["Cheap"], cons: ["Still 1970s trains without air-conditioning"] },
    ],
    choices: [
      {
        label: "Sign the PPP with Reliance Rail",
        tags: ["tender", "finance"],
        effects: { govt: 3 },
        project: {
          id: "waratah", name: "Waratah fleet (PPP)", tags: ["tender"], months: 60, totalCost: 120, delayRisk: 0.15, legacy: 4,
          onComplete: {
            fleet: 20, trust: 6, flags: { subsidyBoost: -8 },
            addFleet: [{ id: "A", name: "Waratah (A sets)", family: "Downer Waratah", cars: 626, builtYear: 2012, role: "Suburban" }],
            retireFleet: [{ id: "S", cars: 440 }],
          },
        },
      },
      {
        label: "Buy Tangara-family trains outright",
        available: (s) => s.stats.govt >= 55,
        lockedReason: "Treasury will only fund an outright purchase with Government Confidence of 55 or more.",
        tags: ["tender"],
        effects: { cash: 1200, govt: -2 },
        project: {
          id: "s_replacement_ugl", name: "S set replacement fleet", tags: ["tender"], months: 60, totalCost: 1500, delayRisk: 0.07, legacy: 4,
          onComplete: {
            fleet: 20, trust: 6,
            addFleet: [{ id: "TX", name: "Tangara family (new build)", family: "Goninan Tangara", cars: 626, builtYear: 2011, role: "Suburban" }],
            retireFleet: [{ id: "S", cars: 440 }],
          },
        },
      },
      {
        label: "Life-extend the S sets",
        project: {
          id: "s_life_ext", name: "S set life extension", tags: ["project"], months: 24, totalCost: 150, delayRisk: 0.05,
          onComplete: { fleet: 6 },
        },
      },
    ],
  },
];
