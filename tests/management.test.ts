// v0.6 management systems: the operating plan, workforce, delegation and the bargaining table.
import { describe, expect, it } from "vitest";
import { acknowledge, advance, answerPressConference, choose, decideContract, deserialize, newGame, setDelegation, setPlan, submitOffer } from "../src/engine/game";
import { d, monthIndex } from "../src/engine/dates";
import { canDelegate, REMITS } from "../src/engine/delegation";
import { forecast } from "../src/engine/forecast";
import { acceptChance } from "../src/engine/negotiation";
import { DEFAULT_PLAN, fatigueTarget, normalisePlan } from "../src/engine/plan";
import { budget, equilibrium, eventById } from "../src/engine/sim";
import { choiceAvailable } from "../src/engine/game";
import type { GameState } from "../src/engine/types";

const fresh = (seed = 1) => newGame({ ceoName: "Test", background: "engineer", character: "straight", mode: "realist", seed });

/** Plays forward, taking the first available option on any card, until the given month. */
function runTo(s: GameState, year: number, month: number): GameState {
  const until = monthIndex(d(year, month));
  for (let g = 0; g < 1000 && !s.over && monthIndex(s.date) < until; g++) {
    const top = s.queue[0];
    if (!top) { s = advance(s, 1); continue; }
    if (top.kind === "event") {
      const ev = eventById(top.eventId);
      s = choose(s, ev.choices.findIndex((c) => choiceAvailable(s, c))).state;
    } else if (top.kind === "contract") s = decideContract(s, true);
    else if (top.kind === "press") s = answerPressConference(s, ["honest", "honest", "honest"]).state;
    else if (top.kind === "ending" || top.kind === "sacked") break;
    else s = acknowledge(s);
  }
  return s;
}

describe("operating plan", () => {
  it("starts on the default plan and clamps dials to their ranges", () => {
    const s = fresh();
    expect(s.plan).toEqual(DEFAULT_PLAN);
    const p = normalisePlan({ serviceLevel: 500, recovery: -3, intake: 17.4 });
    expect(p.serviceLevel).toBe(115);
    expect(p.recovery).toBe(0);
    expect(p.intake).toBe(17);
  });

  it("forecasts the current plan as no change", () => {
    const s = fresh();
    expect(forecast(s, s.plan)).toEqual(forecast(s));
  });

  it("recovery time lifts on-time running; extra services cost it but earn fares", () => {
    const s = fresh();
    const base = forecast(s);
    expect(forecast(s, { recovery: 6 }).otp).toBeGreaterThan(base.otp);
    expect(forecast(s, { serviceLevel: 112 }).otp).toBeLessThan(base.otp);
    expect(budget(setPlan(s, { serviceLevel: 112 })).fares).toBeGreaterThan(budget(s).fares);
  });

  it("track budget only works with track access", () => {
    const s = fresh();
    const rich = equilibrium(setPlan(s, { infraBudget: 45 })).track;
    expect(rich).toBeGreaterThan(equilibrium(s).track);
    expect(equilibrium(setPlan(s, { infraBudget: 45, possessions: 0 })).track).toBeLessThan(rich - 5);
  });

  it("dials cost money", () => {
    const s = fresh();
    expect(budget(setPlan(s, { safetyBudget: 10, customerBudget: 10 })).net).toBeLessThan(budget(s).net - 14);
  });
});

describe("workforce", () => {
  it("trainees take a year to qualify, so intake decides crews two years out", () => {
    const none = runTo(setPlan(fresh(), { intake: 0 }), 2005, 2);
    const lots = runTo(setPlan(fresh(), { intake: 45 }), 2005, 2);
    expect(lots.workforce.crews).toBeGreaterThan(none.workforce.crews + 400);
    expect(lots.systems.crew).toBeGreaterThan(none.systems.crew);
  });

  it("overtime raises fatigue", () => {
    const s = fresh();
    expect(fatigueTarget(setPlan(s, { overtimeCap: 20 }))).toBeGreaterThan(fatigueTarget(setPlan(s, { overtimeCap: 4 })) + 30);
  });
});

describe("delegation", () => {
  it("routine events are handled by executives and reported, not put on your desk", () => {
    const s = runTo(fresh(3), 2006, 1);
    const cards = Object.keys(s.fired).filter((id) => canDelegate(eventById(id)));
    expect(cards.length).toBeGreaterThan(0);
    expect(s.inbox.some((m) => m.subject.startsWith("Handled:"))).toBe(true);
  });

  it("taking a remit back makes its events come to you", () => {
    let s = fresh(3);
    for (const r of REMITS) s = setDelegation(s, r, { personal: true });
    s = runTo(s, 2006, 1);
    expect(Object.keys(s.fired).some((id) => canDelegate(eventById(id)))).toBe(true);
    expect(s.flags.delegated).toBeUndefined();
    expect(s.inbox.some((m) => m.subject.startsWith("Handled:"))).toBe(false);
  });
});

describe("bargaining table", () => {
  it("enterprise agreement talks open in June 2004 with a claim and a deadline", () => {
    const s = runTo(fresh(), 2004, 6);
    expect(s.negotiation?.title).toMatch(/Enterprise Agreement 2004/);
    expect(monthIndex(s.negotiation!.deadline)).toBe(monthIndex(d(2004, 9)));
  });

  it("better offers are more likely to be accepted", () => {
    const s = runTo(fresh(), 2004, 6);
    const claim = s.negotiation!.claim;
    expect(acceptChance(s, { ...claim, wage: 3 })).toBeLessThan(acceptChance(s, claim));
    expect(acceptChance(s, { ...claim, flexibility: 2 })).toBeLessThan(acceptChance(s, claim));
  });

  it("only one offer a month; an accepted deal closes talks and sets the next round", () => {
    let s = runTo(fresh(), 2004, 6);
    const r = submitOffer(s, { ...s.negotiation!.claim, wage: 7 });
    expect(() => submitOffer(r.state, { ...s.negotiation!.claim, wage: 7 })).toThrow();
    if (r.accepted) {
      s = r.state;
      expect(s.negotiation).toBeUndefined();
      expect(s.deals[0].offer.wage).toBe(7);
      expect(s.flags.nextEba).toBe(monthIndex(d(2004 + s.deals[0].offer.years, 6)));
    }
  });

  it("missing the deadline starts industrial action", () => {
    const s = runTo(fresh(), 2004, 10);
    expect(s.negotiation?.status).toBe("action");
    expect(s.news.some((n) => /stoppages/.test(n.text))).toBe(true);
  });
});

describe("old saves", () => {
  it("maps v0.5 policies onto the plan dials", () => {
    const s = fresh() as unknown as Record<string, unknown>;
    delete s.plan; delete s.workforce; delete s.delegation; delete s.deals;
    s.policies = { maintenance: "intensive", recruitment: "expand", fares: "freeze" };
    const loaded = deserialize(JSON.stringify(s));
    expect(loaded.plan.infraBudget).toBeGreaterThan(DEFAULT_PLAN.infraBudget);
    expect(loaded.plan.intake).toBeGreaterThan(DEFAULT_PLAN.intake);
    expect(loaded.plan.fareChange).toBeLessThan(0);
    expect(loaded.workforce.crews).toBeGreaterThan(0);
    expect(loaded.delegation.operations.personal).toBe(false);
  });
});
