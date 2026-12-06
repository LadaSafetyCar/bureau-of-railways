// The bargaining table: enterprise agreements and disputes are negotiated with sliders,
// not picked from a list. The union's chance of accepting is visible and moves with your offer,
// their mood, workforce morale, your IR Director and how long a strike has dragged on.
import { addMonths, d, formatDate, monthIndex } from "./dates";
import { applyEffects, clamp, round1 } from "./effects";
import { adjustMinister, adjustUnion } from "./people";
import { recordRailShock } from "./politics";
import { chance } from "./rng";
import { mail, senderFor, staffFactor } from "./staff";
import type { GameState, Negotiation, Offer } from "./types";

/** Treasury's wages policy: rises above this annoy the Minister. */
export const WAGES_POLICY = 3;

export const OFFER_LIMITS = { wage: { min: 1, max: 7, step: 0.25 }, flexibility: { min: 0, max: 2 }, years: { min: 2, max: 4 } };

const unionName = (s: GameState) => `${s.union.name}, ${s.union.title}`;

export function defaultOffer(s: GameState): Offer {
  const n = s.negotiation;
  return n ? { ...n.claim, wage: WAGES_POLICY } : { wage: WAGES_POLICY, flexibility: 0, fatigueLimits: false, years: 3 };
}

/** The union's chance of accepting this offer, 0-1. */
export function acceptChance(s: GameState, o: Offer): number {
  const n = s.negotiation;
  if (!n) return 0;
  const c = n.claim;
  let x = (s.union.mood - 45) / 25 + (s.stats.morale - 40) / 40;
  x += (o.wage - c.wage) * 0.9;
  // A real pay cut against inflation is a much harder sell.
  x -= Math.max(0, WAGES_POLICY - o.wage) * 1.2;
  x += o.fatigueLimits ? 0.5 : c.fatigueLimits ? -0.4 : 0;
  x -= o.flexibility * 0.55;
  x += (o.years - 3) * (o.wage >= c.wage - 0.5 ? 0.1 : -0.15);
  x += 0.6 * staffFactor(s, "ir");
  if (n.status === "action") x += 0.25 * n.actionMonths;
  if (s.union.trait === "Militant") x -= 0.4;
  if (s.union.trait === "Pragmatic") x += 0.3;
  return round1(clamp(1 / (1 + Math.exp(-(x + 0.2) * 2.2)), 0.02, 0.98) * 100) / 100;
}

/** Extra wages a deal adds each month, $M. */
export function offerCost(o: Offer): number {
  return round1((o.wage - WAGES_POLICY) * 0.95);
}

/** The IR Director's read of the lowest pay rise the union would likely take, given the other terms. */
export function irAdvice(s: GameState, o: Offer): string | null {
  if (!s.negotiation || !s.staff.ir) return null;
  for (let w = OFFER_LIMITS.wage.min; w <= OFFER_LIMITS.wage.max; w += OFFER_LIMITS.wage.step) {
    if (acceptChance(s, { ...o, wage: w }) >= 0.6) {
      // A weaker director reads the room less precisely.
      const err = Math.round((1 - (staffFactor(s, "ir") + 1) / 2) * 4) * 0.25;
      return `${s.staff.ir.name} thinks they would settle at about ${(w + err).toFixed(2)}% with these terms.`;
    }
  }
  return `${s.staff.ir.name} doesn't think any pay rise would close this with these terms.`;
}

function openTalks(s: GameState, n: Negotiation) {
  s.negotiation = n;
  mail(s, unionName(s), n.title,
    `Our claim: a ${n.claim.wage}% annual pay rise${n.claim.fatigueLimits ? ", hard limits on hours" : ""}, ` +
    `no new rostering flexibility, over ${n.claim.years} years. We expect a serious offer by ${formatDate(n.deadline)}.` +
    `\n\nMake your offers at the bargaining table on the Workforce screen.`, "neutral");
  s.news.unshift({ date: { ...s.date }, text: `${n.title}: the union has tabled its claim.`, tone: "neutral" });
}

/** Opens enterprise agreement talks when the current deal runs out. */
export function openScheduledTalks(s: GameState) {
  if (s.negotiation) return;
  const due = typeof s.flags.nextEba === "number" ? s.flags.nextEba : monthIndex(d(2004, 6));
  if (monthIndex(s.date) !== due) return;
  const wage = round1(clamp(4.25 + (45 - s.stats.morale) / 40 + (45 - s.union.mood) / 50, 3.5, 6.5) * 4) / 4;
  openTalks(s, {
    title: `Enterprise Agreement ${s.date.year}`,
    claim: { wage: Math.round(wage * 4) / 4, flexibility: 0, fatigueLimits: true, years: 3 },
    opened: { ...s.date }, deadline: addMonths(s.date, 3), offers: 0, status: "open", actionMonths: 0,
  });
}

/** A furious union walks out over conditions; you settle it at the table. */
export function startDispute(s: GameState) {
  if (s.negotiation) {
    if (s.negotiation.status === "open") s.negotiation.deadline = { ...s.date };
    return;
  }
  openTalks(s, {
    title: "Dispute over rosters and conditions",
    claim: { wage: 4, flexibility: 0, fatigueLimits: true, years: 2 },
    opened: { ...s.date }, deadline: { ...s.date }, offers: 0, status: "open", actionMonths: 0,
  });
}

function beginAction(s: GameState) {
  const n = s.negotiation!;
  n.status = "action";
  recordRailShock(s, -0.8, "Rail strike");
  mail(s, unionName(s), "Notice of industrial action",
    "Our members have voted. Rolling stoppages start this week and will continue until we have a fair offer.", "bad");
  s.news.unshift({ date: { ...s.date }, text: "Rail unions begin rolling stoppages.", tone: "bad" });
}

/** Monthly: deadlines pass, strikes bite. */
export function negotiationTick(s: GameState) {
  const n = s.negotiation;
  if (!n) return;
  const now = monthIndex(s.date);
  if (n.status === "open" && now === monthIndex(n.deadline) - 1) {
    mail(s, senderFor(s, "ir"), `${n.title}: one month left`,
      "The union's deadline is next month. Without an offer they accept, expect industrial action.", "bad");
  }
  if (n.status === "open" && now >= monthIndex(n.deadline)) beginAction(s);
  else if (n.status === "action") {
    n.actionMonths += 1;
    s.systems.crew = clamp(s.systems.crew - 2);
    applyEffects(s, { morale: -1 }, { raw: true });
    adjustUnion(s, -1);
  }
}

export interface OfferResult {
  accepted: boolean;
  chance: number;
  message: string;
}

/** Put an offer on the table. One offer a month; the union decides on the spot. */
export function makeOffer(s: GameState, o: Offer): OfferResult {
  const n = s.negotiation;
  if (!n) throw new Error("No negotiation is open");
  const now = monthIndex(s.date);
  if (n.lastOfferMonth === now) throw new Error("You have already made an offer this month. Continue to the next month to try again.");
  const offer: Offer = {
    wage: clamp(o.wage, OFFER_LIMITS.wage.min, OFFER_LIMITS.wage.max),
    flexibility: Math.round(clamp(o.flexibility, 0, 2)),
    fatigueLimits: !!o.fatigueLimits,
    years: Math.round(clamp(o.years, 2, 4)),
  };
  const p = acceptChance(s, offer);
  n.lastOfferMonth = now;
  n.offers += 1;
  if (!chance(s, p)) {
    adjustUnion(s, -2, n.offers >= 3 ? "Kept making offers we couldn't accept" : undefined);
    const message = `${s.union.name} rejects the offer of ${offer.wage}%. ` +
      (offer.flexibility > 0 ? "They won't give up rostering conditions cheaply. " : "") +
      (!offer.fatigueLimits && n.claim.fatigueLimits ? "Fatigue limits matter to them. " : "") +
      "You can make another offer next month.";
    mail(s, unionName(s), `${n.title}: offer rejected`, message, "bad");
    return { accepted: false, chance: p, message };
  }
  settle(s, offer);
  const message = `Deal. ${offer.wage}% a year for ${offer.years} years` +
    `${offer.fatigueLimits ? ", with fatigue limits" : ""}${offer.flexibility ? `, and ${offer.flexibility === 2 ? "full" : "some"} rostering flexibility` : ""}.`;
  return { accepted: true, chance: p, message };
}

function settle(s: GameState, o: Offer) {
  const n = s.negotiation!;
  const above = o.wage - WAGES_POLICY;
  s.flags.wageDeal = round1((typeof s.flags.wageDeal === "number" ? s.flags.wageDeal : 0) + offerCost(o));
  s.flags.fatigueLimit = o.fatigueLimits;
  s.flags.rosterFlex = o.flexibility;
  applyEffects(s, { morale: round1(above * 3 + (o.fatigueLimits ? 3 : 0) - o.flexibility * 2.5 + (n.status === "action" ? 2 : 0)), culture: o.fatigueLimits ? 2 : 0 }, { tags: ["industrial", "negotiation"] });
  if (above > 0) adjustMinister(s, -above * 4, `You agreed a ${o.wage}% pay rise against wages policy`);
  else adjustMinister(s, 3, "You held the line on wages");
  if (above > 0.5) applyEffects(s, { govt: round1(-(above - 0.5) * 1.5) }, { tags: ["industrial"] });
  adjustUnion(s, round1(above * 3 + (o.fatigueLimits ? 3 : 0) - o.flexibility * 2), `${n.title} settled at ${o.wage}%`);
  s.deals.unshift({ date: { ...s.date }, offer: o, untilYear: s.date.year + o.years });
  s.flags.nextEba = monthIndex(d(s.date.year + o.years, 6));
  mail(s, senderFor(s, "ir"), `${n.title} settled`,
    `Signed: ${o.wage}% a year for ${o.years} years${o.fatigueLimits ? ", fatigue limits (overtime capped at 10 hours a week)" : ""}` +
    `${o.flexibility ? `, ${o.flexibility === 2 ? "full" : "some"} rostering flexibility` : ""}. ` +
    `It adds $${offerCost(o)}M a month to wages against Treasury policy.${n.status === "action" ? " The stoppages are over." : ""}`, "good");
  s.news.unshift({ date: { ...s.date }, text: `${n.title} settled at ${o.wage}%${n.status === "action" ? " after " + n.actionMonths + " months of stoppages" : ""}.`, tone: "good" });
  s.negotiation = undefined;
}
