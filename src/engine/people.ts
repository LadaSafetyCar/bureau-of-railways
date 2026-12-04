// People outside RailCorp: the Transport Minister, the rail union's State Secretary, and the press.
// They have moods and memories, like the personalities in Football Manager and Motorsport Manager.
import { ELECTIONS, PARTY_PROFILES } from "../content/history";
import { monthIndex } from "./dates";
import { clamp, round1, applyEffects } from "./effects";
import { averageCrowding } from "./lines";
import { chance, nextRandom } from "./rng";
import { otp } from "./sim";
import { mail, staffFactor } from "./staff";
import type { Choice, GameEvent, GameState, Party, Personality, PressQuestion, PressTone } from "./types";

const FIRST = ["Carl", "Joanne", "Michael", "Linda", "Eric", "Gladys", "John", "Penny", "Andrew", "Kristina", "David", "Jodi", "Barry", "Rhoda", "Frank"];
const LAST = ["Scully", "Rees", "Costa", "Watkins", "Lynch", "Beattie", "Walsh", "Hanlon", "Mitchell", "Doran", "Gibbons", "Marr", "Pearce", "Tierney", "Kane"];
const MINISTER_TRAITS = ["Micromanager", "Penny-pincher", "Champion of rail", "Media performer", "Reluctant minister"];
const UNION_TRAITS = ["Militant", "Pragmatic", "Old school", "Ambitious"];

function name(s: GameState, avoid: string[] = []) {
  for (;;) {
    const n = `${FIRST[Math.floor(nextRandom(s) * FIRST.length)]} ${LAST[Math.floor(nextRandom(s) * LAST.length)]}`;
    const surname = n.split(" ")[1];
    if (!avoid.some((a) => a.split(" ")[1] === surname)) return n;
  }
}

export function newMinister(s: GameState): Personality {
  return {
    name: name(s, s.union ? [s.union.name] : []), title: "Minister for Transport",
    trait: MINISTER_TRAITS[Math.floor(nextRandom(s) * MINISTER_TRAITS.length)], mood: 48, memory: [],
  };
}

export function newUnionLeader(s: GameState): Personality {
  return {
    name: name(s, s.minister ? [s.minister.name] : []), title: "State Secretary, Rail Union",
    trait: UNION_TRAITS[Math.floor(nextRandom(s) * UNION_TRAITS.length)], mood: 42, memory: [],
  };
}

export function moodWord(m: number): string {
  return m >= 75 ? "Delighted" : m >= 58 ? "Pleased" : m >= 42 ? "Neutral" : m >= 25 ? "Annoyed" : "Furious";
}

function remember(p: Personality, s: GameState, text: string, good: boolean) {
  // Repeated grievances refresh the date instead of filling the list.
  const same = p.memory.findIndex((m) => m.text === text);
  if (same >= 0) p.memory.splice(same, 1);
  p.memory.unshift({ date: { ...s.date }, text, good });
  if (p.memory.length > 12) p.memory.length = 12;
}

export function adjustMinister(s: GameState, delta: number, why?: string) {
  if (!delta) return;
  const m = s.minister;
  const scaled = m.trait === "Micromanager" ? delta * 1.3 : delta;
  m.mood = round1(clamp(m.mood + scaled));
  if (why && Math.abs(delta) >= 3) remember(m, s, why, delta > 0);
}

export function adjustUnion(s: GameState, delta: number, why?: string) {
  if (!delta) return;
  const u = s.union;
  const scaled = u.trait === "Militant" && delta < 0 ? delta * 1.4 : u.trait === "Pragmatic" ? delta * 0.8 : delta;
  u.mood = round1(clamp(u.mood + scaled));
  if (why && Math.abs(delta) >= 3) remember(u, s, why, delta > 0);
}

/** How a decision lands with the Minister and the union. */
export function reactToChoice(s: GameState, ev: GameEvent, c: Choice) {
  const tags = c.tags ?? [];
  const e = c.effects ?? {};
  let minister = 0;
  if (tags.includes("politics")) minister += 3;
  if (tags.includes("transparency")) minister -= s.minister.trait === "Media performer" ? 1 : 3;
  if ((e.govt ?? 0) > 0) minister += 2;
  if ((e.govt ?? 0) < -3) minister -= 3;
  if ((e.cash ?? 0) < -20 && s.minister.trait === "Penny-pincher") minister -= 3;
  if (tags.includes("modernise") && s.minister.trait === "Champion of rail") minister += 3;
  adjustMinister(s, minister, `${ev.title}: you chose "${c.label}"`);

  let union = 0;
  if ((e.morale ?? 0) >= 4) union += 4;
  else if ((e.morale ?? 0) > 0) union += 2;
  if ((e.morale ?? 0) <= -4) union -= 5;
  else if ((e.morale ?? 0) < 0) union -= 2;
  if (tags.includes("negotiation")) union += 2;
  adjustUnion(s, union, `${ev.title}: you chose "${c.label}"`);
}

/** Monthly drift: moods settle toward how things are going. */
export function peopleTick(s: GameState) {
  const mTarget = 50 + (s.stats.govt - 50) * 0.5;
  s.minister.mood = round1(clamp(s.minister.mood + (mTarget - s.minister.mood) * 0.03));
  const uTarget = 45 + (s.stats.morale - 45) * 0.6 + PARTY_PROFILES[s.government.party].unionClimate;
  s.union.mood = round1(clamp(s.union.mood + (uTarget - s.union.mood) * 0.03));
  // A furious union walks out.
  const militancy = s.union.trait === "Militant" ? 1.5 : s.union.trait === "Pragmatic" ? 0.6 : 1;
  if (s.union.mood < 25 && chance(s, 0.05 * militancy) && !s.queue.some((q) => q.kind === "event" && q.eventId === "strike")) {
    s.queue.push({ kind: "event", eventId: "strike" });
    s.railShocks?.unshift({ date: { ...s.date }, swing: -0.8, text: "Rail strike" });
    mail(s, `${s.union.name}, ${s.union.title}`, "Notice of industrial action", "Our members have voted. You were warned.", "bad");
  }
}

// ---------- Quarterly actions ----------

export type PeopleAction = "lobby" | "brief" | "opposition" | "contract" | "concede" | "hardline" | "charter";

export const ACTIONS: Record<PeopleAction, { label: string; who: "minister" | "union"; blurb: string; party?: Party; once?: boolean }> = {
  lobby: { label: "Ask the Minister for money", who: "minister", blurb: "Works if they like you (mood 55+). Spends goodwill either way." },
  brief: { label: "Give the Minister a private briefing", who: "minister", blurb: "No surprises. Improves their mood." },
  concede: { label: "Offer the union a concession", who: "union", blurb: "Small improvements to rosters and facilities. Costs $4M." },
  hardline: { label: "Take a hard line with the union", who: "union", blurb: "The union won't forget. A Coalition Minister loves it." },
  opposition: { label: "Brief the Opposition", who: "minister", blurb: "Annoys the Minister now. If the Opposition wins the next election, their Minister starts on your side." },
  contract: { label: "Propose contracting out track maintenance", who: "minister", party: "Coalition", once: true, blurb: "Saves $4M a month. The union will be furious, and track condition settles 3 points lower." },
  charter: { label: "Sign a joint safety charter with the union", who: "union", party: "Labor", once: true, blurb: "Costs $3M. Builds safety culture and trust with the union." },
};

/** Why an action can't be taken now, or null. */
export function actionBlocked(s: GameState, a: PeopleAction): string | null {
  const def = ACTIONS[a];
  if (def.party && s.government.party !== def.party) return `Only a ${def.party} government would agree to this.`;
  if (def.once && s.flags[`did_${a}`]) return "Already done.";
  if (a === "contract" && s.flags.outsourced) return "Maintenance is already contracted out.";
  const wait = actionCooldown(s, a);
  if (wait > 0) return `Available in ${wait} month${wait === 1 ? "" : "s"}`;
  return null;
}

export function actionCooldown(s: GameState, a: PeopleAction): number {
  const key = ACTIONS[a].who;
  const last = s.cooldowns[key];
  if (last === undefined) return 0;
  const months = s.date.year * 12 + s.date.month - last;
  return Math.max(0, 3 - months);
}

export function doAction(s: GameState, a: PeopleAction): string {
  const blocked = actionBlocked(s, a);
  if (blocked) throw new Error(blocked);
  s.cooldowns[ACTIONS[a].who] = s.date.year * 12 + s.date.month;
  if (ACTIONS[a].once) s.flags[`did_${a}`] = true;
  const profile = PARTY_PROFILES[s.government.party];
  switch (a) {
    case "lobby": {
      if (s.minister.mood >= 55) {
        const amount = Math.round(20 + s.minister.mood * 0.5);
        applyEffects(s, { cash: amount });
        adjustMinister(s, -8, `You asked for $${amount}M and got it`);
        return `${s.minister.name} finds $${amount}M in the budget, and reminds you that it was a favour.`;
      }
      adjustMinister(s, -4, "You asked for money at a bad time");
      applyEffects(s, { govt: -1 });
      return `${s.minister.name} says no, and seems irritated that you asked.`;
    }
    case "brief":
      adjustMinister(s, 5, "You kept them in the loop");
      return `${s.minister.name} appreciates the heads-up.`;
    case "concede":
      applyEffects(s, { cash: -4, morale: 2 }, { tags: ["industrial"] });
      adjustUnion(s, 8, "You offered a concession");
      if (profile.concedeMinister) adjustMinister(s, profile.concedeMinister, "You gave in to the union");
      return `${s.union.name} accepts, and tells members it was a win.`;
    case "hardline":
      adjustUnion(s, -7, "You took a hard line");
      adjustMinister(s, profile.hardlineMinister, "You stood up to the union");
      applyEffects(s, { govt: 1 });
      return profile.hardlineMinister >= 3
        ? `${s.union.name} storms out. The Minister's office sends a thumbs up.`
        : `${s.union.name} storms out. The Minister's office is quiet; this government needs the unions.`;
    case "opposition": {
      const next = ELECTIONS.find((e) => monthIndex(e.date) > monthIndex(s.date));
      adjustMinister(s, -4, "You went behind their back to the Opposition");
      applyEffects(s, { govt: -2 });
      if (next) s.flags.briefedOpposition = next.date.year;
      return next
        ? `The Shadow Minister is grateful for the briefing. ${s.minister.name} has heard about it.`
        : "There are no more elections before the end of your term. The Shadow Minister is polite but uninterested.";
    }
    case "contract":
      s.flags.outsourced = true;
      adjustMinister(s, 8, "You offered to contract out maintenance");
      adjustUnion(s, -15, "You contracted out track maintenance");
      applyEffects(s, { morale: -4 }, { tags: ["industrial"] });
      return `${s.minister.name} is delighted. Track maintenance goes to a private contractor, saving $4M a month. ${s.union.name} calls it a betrayal.`;
    case "charter":
      applyEffects(s, { cash: -3, culture: 4, safety: 1 }, { tags: ["safety"] });
      adjustUnion(s, 10, "You signed a joint safety charter");
      return `You and ${s.union.name} sign a joint safety charter. Drivers and managers will investigate incidents together.`;
  }
}

// ---------- Press conferences ----------

const QUESTIONS: Record<PressQuestion["topic"], (s: GameState) => string> = {
  otp: (s) => `On-time running is ${Math.round(otp(s))}%. Commuters say they can't rely on you. What do you tell them?`,
  safety: (s) => `Your Safety rating is ${Math.round(s.stats.safety)}. Can you promise Waterfall won't happen again?`,
  crowding: (s) => `Peak trains are running at ${Math.round(averageCrowding(s))}% of seats on average. When will people get a seat?`,
  industrial: (s) => `${s.union.name} says relations with management are "${moodWord(s.union.mood).toLowerCase()}". Are strikes coming?`,
  money: (s) => `RailCorp has ${s.cash < 0 ? "a deficit of" : "a reserve of"} $${Math.abs(Math.round(s.cash))}M. Is taxpayers' money being well spent?`,
  projects: (s) => {
    const late = s.projects.filter((p) => p.delays > 0);
    return late.length ? `${late[0].name} is running ${late[0].delays} months late. Who is accountable?` : "Your projects seem to be on schedule. Isn't that just luck?";
  },
  incident: () => "After this month's incident, why should anyone trust CityRail's safety claims?",
};

/** How well you are actually doing on a topic, -1 (badly) to +1 (well). */
function performance(s: GameState, topic: PressQuestion["topic"]): number {
  switch (topic) {
    case "otp": return clamp((otp(s) - 82) / 12, -1, 1);
    case "safety": return clamp((s.stats.safety - 50) / 30, -1, 1);
    case "crowding": return clamp((112 - averageCrowding(s)) / 20, -1, 1);
    case "industrial": return clamp((s.union.mood - 45) / 30, -1, 1);
    case "money": return s.cash >= 0 ? 0.3 : -0.6;
    case "projects": return s.projects.some((p) => p.delays > 2) ? -0.5 : 0.3;
    case "incident": return -0.6;
  }
}

export function pressConference(s: GameState, reason: string) {
  const pool: PressQuestion["topic"][] = ["otp", "safety", "crowding", "industrial", "money", "projects"];
  if (reason === "incident") pool.unshift("incident");
  // Journalists go after your weakest areas first, with a little randomness.
  const ranked = pool
    .map((t) => ({ t, k: performance(s, t) + nextRandom(s) * 0.6 }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 3)
    .map(({ t }) => t);
  if (reason === "incident" && !ranked.includes("incident")) ranked[0] = "incident";
  s.queue.push({
    kind: "press",
    reason,
    questions: ranked.map((t, i) => ({ id: `${t}-${i}`, topic: t, text: QUESTIONS[t](s) })),
  });
}

export const TONES: Record<PressTone, { label: string; blurb: string }> = {
  confident: { label: "Confident", blurb: "Talk up the progress. Great if true, a disaster if not." },
  honest: { label: "Honest", blurb: "Admit the problems and explain the plan. Safe, slow credit." },
  deflect: { label: "Deflect", blurb: "Blame the past and change the subject. The Minister likes it; the public doesn't." },
};

export function answerPress(s: GameState, tones: PressTone[]): { trust: number; minister: number; lines: string[] } {
  const top = s.queue[0];
  if (top?.kind !== "press") throw new Error("No press conference");
  const comms = 1 + 0.3 * staffFactor(s, "comms");
  let trust = 0;
  let minister = 0;
  const lines: string[] = [];
  top.questions.forEach((q, i) => {
    const perf = performance(s, q.topic);
    const tone = tones[i] ?? "honest";
    if (tone === "confident") {
      const t = perf >= 0 ? 3 * perf * comms : 5 * perf;
      trust += t;
      lines.push(perf >= 0 ? `Your confident answer on ${q.topic} rang true.` : `Your confident answer on ${q.topic} was torn apart by the evening news.`);
    } else if (tone === "honest") {
      trust += (perf < 0 ? 1.5 : 1) * comms;
      if (perf < 0) minister -= 1.5;
      lines.push(`Your honest answer on ${q.topic} earned grudging respect.`);
    } else {
      trust -= 1.5;
      minister += 1.5;
      lines.push(`You deflected on ${q.topic}. The Minister's office was pleased; talkback radio wasn't.`);
    }
  });
  applyEffects(s, { trust: round1(trust) }, { tags: ["media"] });
  adjustMinister(s, round1(minister), minister > 0 ? "You protected the government at a press conference" : "Your candour embarrassed the government");
  s.queue.shift();
  s.news.unshift({ date: { ...s.date }, text: `Press conference: ${trust >= 0 ? "a good day" : "a rough day"} in front of the cameras.`, tone: trust >= 0 ? "good" : "bad" });
  return { trust: round1(trust), minister: round1(minister), lines };
}
