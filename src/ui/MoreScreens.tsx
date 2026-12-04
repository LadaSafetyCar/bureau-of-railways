// Network (lines and map), HQ and research, and Stakeholders screens.
import { useState } from "react";
import { FACILITIES, RESEARCH } from "../content/hq";
import { LINE_BY_ID, LINES } from "../content/lines";
import { formatDate } from "../engine/dates";
import { costMultiplier } from "../engine/effects";
import { facilityBlocked, facilitySpec, level, researchBlocked, researched } from "../engine/hq";
import { allLineMetrics, averageCrowding, LINE_WORKS, lineWorkBlocked, lineWorkSpec, ridership, type LineWork } from "../engine/lines";
import { ACTIONS, actionBlocked, moodWord, type PeopleAction } from "../engine/people";
import { forecast, nextElection, yearsInOffice } from "../engine/politics";
import { PARTY_PROFILES } from "../content/history";
import type { FacilityId, GameState, Personality } from "../engine/types";
import { Bar } from "./Charts";
import { NetworkMap } from "./NetworkMap";

const otpTone = (v: number) => (v < 75 ? "bad" : v < 88 ? "mid" : "good");
const crowdTone = (v: number) => (v > 130 ? "bad" : v > 110 ? "mid" : "good");

// ---------- Lines ----------

export function LinesPanel({ game: s, onWork }: { game: GameState; onWork: (line: string, w: LineWork) => void }) {
  const [sel, setSel] = useState<string>("western");
  const metrics = allLineMetrics(s);
  const byId = Object.fromEntries(metrics.map((m) => [m.id, m]));
  const services = Object.fromEntries(Object.entries(s.lines).map(([k, v]) => [k, v.services]));
  const m = byId[sel];
  const def = LINE_BY_ID[sel];
  return (
    <div className="screen lines-screen">
      <div className="panel map-panel">
        <div className="row spread">
          <h2>Network map</h2>
          <span className="muted small">Click a line. Red dots are delayed trains.</span>
        </div>
        <NetworkMap metrics={byId} selected={sel} onSelect={setSel} services={services} />
      </div>
      <div className="col">
        <div className="panel">
          <h2 style={{ color: def.color }}>{def.name} line</h2>
          <div className="line-figs">
            <div><span className="muted small">On time</span><strong className={otpTone(m.otp)}>{Math.round(m.otp)}%</strong></div>
            <div><span className="muted small">Peak crowding</span><strong className={crowdTone(m.crowding)}>{m.crowding}%</strong></div>
            <div><span className="muted small">Extra services</span><strong>{s.lines[sel].services}</strong></div>
          </div>
          <div className="mini-bars">
            <span>Track</span><Bar value={m.track} tone={m.track < 45 ? "bad" : m.track < 65 ? "mid" : "good"} />
            <span>Signalling</span><Bar value={m.signalling} tone={m.signalling < 45 ? "bad" : m.signalling < 65 ? "mid" : "good"} />
          </div>
          <h2>Line works</h2>
          <div className="works">
            {(Object.keys(LINE_WORKS) as LineWork[]).map((w) => {
              const spec = lineWorkSpec(sel, w);
              const blocked = lineWorkBlocked(s, sel, w);
              const cost = Math.round(spec.totalCost * costMultiplier(s, [...(spec.tags ?? []), "project"]));
              return (
                <button key={w} className="choice" disabled={!!blocked} onClick={() => onWork(sel, w)}>
                  <span className="choice-label">{LINE_WORKS[w].name}</span>
                  <span className="choice-detail">{LINE_WORKS[w].blurb}</span>
                  <span className="choice-detail">${cost}M over {spec.months} months{w === "services" ? ", then $0.6M a month to run" : ""}</span>
                  {blocked && <span className="choice-locked">{blocked}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="panel span-all">
        <h2>All lines</h2>
        <table className="table clickable">
          <thead><tr><th>Line</th><th>On time</th><th>Crowding</th><th>Track</th><th>Signalling</th><th>Extra services</th></tr></thead>
          <tbody>
            {LINES.map((l) => {
              const lm = byId[l.id];
              return (
                <tr key={l.id} className={sel === l.id ? "selected" : ""} onClick={() => setSel(l.id)}>
                  <td><i className="swatch" style={{ background: l.color }} />{l.name}</td>
                  <td className={otpTone(lm.otp)}>{Math.round(lm.otp)}%</td>
                  <td className={crowdTone(lm.crowding)}>{lm.crowding}%</td>
                  <td>{Math.round(lm.track)}</td>
                  <td>{Math.round(lm.signalling)}</td>
                  <td>{s.lines[l.id].services}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted small">
          Demand is {Math.round(ridership(s) * 100)}% of 2003 levels and grows with population and Public Trust. Average peak crowding is{" "}
          {Math.round(averageCrowding(s))}% of seats. New fleets and extra services relieve it.
        </p>
      </div>
    </div>
  );
}

// ---------- HQ and research ----------

export function HQScreen({ game: s, onBuild, onResearch }: {
  game: GameState; onBuild: (id: FacilityId) => void; onResearch: (id: string) => void;
}) {
  const cur = s.research.current;
  const curDef = cur ? RESEARCH.find((r) => r.id === cur.id) : undefined;
  return (
    <div className="screen two">
      <div className="panel">
        <h2>Headquarters facilities</h2>
        <div className="facilities">
          {FACILITIES.map((f) => {
            const lv = level(s, f.id);
            const spec = facilitySpec(s, f.id);
            const blocked = facilityBlocked(s, f.id);
            const building = s.projects.find((p) => p.id === `facility-${f.id}`);
            return (
              <div key={f.id} className="facility">
                <div className="row spread">
                  <strong>{f.name}</strong>
                  <span className="pips">{[1, 2, 3].map((i) => <i key={i} className={i <= lv ? "on" : building && i === lv + 1 ? "building" : ""} />)}</span>
                </div>
                <div className="muted small">{f.blurb}</div>
                <div className="small">Each level: {f.perLevel}. Running cost ${f.upkeep}M, ${f.upkeep * 3}M and ${f.upkeep * 6}M a month at levels 1, 2 and 3.</div>
                {building ? (
                  <div className="small">Building level {lv + 1}: {building.monthsLeft} months left</div>
                ) : spec ? (
                  <button disabled={!!blocked} onClick={() => onBuild(f.id)}>
                    Build level {lv + 1}: ${Math.round(spec.totalCost * costMultiplier(s, ["facility", "project"]))}M, {spec.months} months
                  </button>
                ) : (
                  <div className="small up">Fully built</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="panel">
        <h2>Research and development</h2>
        {level(s, "lab") === 0 && <p className="muted">Build the Engineering Lab to start research.</p>}
        {cur && curDef && (
          <div className="callout calm">
            <span>Researching <strong>{curDef.name}</strong>: about {cur.monthsLeft} months left.</span>
          </div>
        )}
        <ul className="research">
          {RESEARCH.map((r) => {
            const done = researched(s, r.id);
            const blocked = researchBlocked(s, r);
            return (
              <li key={r.id} className={done ? "done" : cur?.id === r.id ? "active" : ""}>
                <div className="row spread">
                  <strong>{done ? "✔ " : ""}{r.name}</strong>
                  <span className="muted small">Lab {r.lab}</span>
                </div>
                <div className="muted small">{r.blurb}</div>
                <div className="small">{r.effect}</div>
                {!done && cur?.id !== r.id && (
                  <button disabled={!!blocked} onClick={() => onResearch(r.id)} title={blocked ?? ""}>
                    {blocked ?? `Start: $${r.cost}M, about ${r.months} months`}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="muted small">An innovative Chief Engineer and a bigger lab make research faster.</p>
      </div>
    </div>
  );
}

// ---------- Stakeholders ----------

function PersonCard({ p, kind }: { p: Personality; kind: "minister" | "union" }) {
  const tone = p.mood < 30 ? "bad" : p.mood < 55 ? "mid" : "good";
  return (
    <div className="person">
      <div className="staff-top">
        <div className="avatar">{p.name.split(" ").map((x) => x[0]).join("")}</div>
        <div>
          <div className="staff-name">{p.name}</div>
          <div className="muted small">{p.title} · {p.trait}</div>
        </div>
      </div>
      <div className="confidence">
        <span>{kind === "minister" ? "Mood toward you" : "Relationship"}</span>
        <Bar value={p.mood} tone={tone} />
        <strong>{moodWord(p.mood)}</strong>
      </div>
      <h3>Remembers</h3>
      {p.memory.length === 0 ? <p className="muted small">Nothing yet.</p> : (
        <ul className="memory">
          {p.memory.slice(0, 6).map((m, i) => (
            <li key={i} className={m.good ? "up" : "down"}>
              <span className="when">{formatDate(m.date)}</span> {m.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function StakeholdersScreen({ game: s, onAction, lastMessage }: {
  game: GameState; onAction: (a: PeopleAction) => void; lastMessage: string;
}) {
  const buttons = (who: "minister" | "union") =>
    (Object.keys(ACTIONS) as PeopleAction[]).filter((a) => ACTIONS[a].who === who).map((a) => {
      const blocked = actionBlocked(s, a);
      return (
        <button key={a} className="choice" disabled={!!blocked} onClick={() => onAction(a)}>
          <span className="choice-label">{ACTIONS[a].label}{ACTIONS[a].party && <span className="tag">{ACTIONS[a].party} only</span>}</span>
          <span className="choice-detail">{ACTIONS[a].blurb}</span>
          {blocked && <span className="choice-locked">{blocked}</span>}
        </button>
      );
    });
  return (
    <div className="screen two">
      <div className="panel">
        <h2>The Minister</h2>
        <PersonCard p={s.minister} kind="minister" />
        <p className="muted small">Their mood moves Government Confidence and the size of Treasury's January grant.</p>
        <div className="works">{buttons("minister")}</div>
      </div>
      <div className="panel">
        <h2>The rail union</h2>
        <PersonCard p={s.union} kind="union" />
        <p className="muted small">A good relationship lifts morale. A furious union may walk out at any time.</p>
        <div className="works">{buttons("union")}</div>
      </div>
      {lastMessage && <div className="panel span-all"><h2>Latest meeting</h2><p>{lastMessage}</p></div>}
      <ElectionPanel game={s} />
    </div>
  );
}

function ElectionPanel({ game: s }: { game: GameState }) {
  const el = nextElection(s);
  const party = s.government.party;
  const years = Math.max(0, Math.floor(yearsInOffice(s)));
  const f = el ? forecast(s, el) : undefined;
  return (
    <div className="panel span-all">
      <h2>Politics</h2>
      <p>
        <strong>{party}</strong> has governed for {years} year{years === 1 ? "" : "s"}.{" "}
        {f && el ? <>Next state election: March {el.date.year}. If it were held today, {party} would get about <strong>{Math.round(f.share)}%</strong> of the two-party vote.</> : "No more elections before the end of your term."}
      </p>
      {f && (
        <div className="line-figs">
          {f.parts.map((p) => (
            <div key={p.label}><span className="muted small">{p.label}</span><strong className={p.value > 0 ? "good" : p.value < 0 ? "bad" : ""}>{p.value > 0 ? "+" : ""}{p.value.toFixed(1)}</strong></div>
          ))}
        </div>
      )}
      <h3>What this government does differently</h3>
      <ul className="small">{PARTY_PROFILES[party].platform.map((x) => <li key={x}>{x}</li>)}</ul>
      <p className="muted small">Elections turn mostly on the general mood and how long a government has been in office. Your railway can move the vote by up to 3 points, more in elections where rail is a big issue.</p>
    </div>
  );
}
