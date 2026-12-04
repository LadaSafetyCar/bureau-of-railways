// The main game screen: a sidebar of screens, a top bar with the Continue button,
// in the style of Football Manager and Motorsport Manager.
import { useRef, useState } from "react";
import { ELECTIONS } from "../content/history";
import { TRAITS } from "../content/traits";
import { metricValue } from "../engine/board";
import { addMonths, d, formatDate, monthIndex, monthsBetween } from "../engine/dates";
import { band } from "../engine/effects";
import { budget, equilibrium, fleetAverageAge, fleetFamilies, otp, zooPenalty } from "../engine/sim";
import { score } from "../engine/score";
import { rating, ROLE_INFO, ROLES, stars } from "../engine/staff";
import type { LineWork } from "../engine/lines";
import type { PeopleAction } from "../engine/people";
import type { FacilityId, GameDate, GameState, HeadlineStat, Policies, PressTone, Role, SystemStat, TrainDesign } from "../engine/types";
import { DesignerScreen } from "./Designer";
import { HQScreen, LinesPanel, StakeholdersScreen } from "./MoreScreens";
import type { LastResult } from "./App";
import { InterruptView, ResultView } from "./Cards";
import { Bar, LineChart } from "./Charts";
import { Sparkline } from "./Sparkline";
import { StaffScreen } from "./StaffView";
import { exportSave, importSave } from "./storage";

export type ScreenId = "home" | "inbox" | "staff" | "network" | "ops" | "fleet" | "designer" | "projects" | "hq" | "people" | "finances" | "board";

const NAV: { id: ScreenId; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "inbox", label: "Inbox", icon: "✉" },
  { id: "staff", label: "Staff", icon: "☺" },
  { id: "network", label: "Network map", icon: "⇄" },
  { id: "ops", label: "Operations", icon: "⚙" },
  { id: "fleet", label: "Fleet", icon: "▤" },
  { id: "designer", label: "Train designer", icon: "✎" },
  { id: "projects", label: "Projects", icon: "⚒" },
  { id: "hq", label: "HQ & R&D", icon: "⌬" },
  { id: "people", label: "Stakeholders", icon: "☏" },
  { id: "finances", label: "Finances", icon: "$" },
  { id: "board", label: "Board", icon: "♜" },
];

const HEADLINE: { key: HeadlineStat; label: string; color: string }[] = [
  { key: "safety", label: "Safety", color: "#ef6b5b" },
  { key: "trust", label: "Public Trust", color: "#4fa3ff" },
  { key: "morale", label: "Morale", color: "#b98cff" },
  { key: "govt", label: "Govt Confidence", color: "#f2b705" },
];

const SYSTEMS: { key: SystemStat; label: string; hint: string }[] = [
  { key: "signalling", label: "Signalling", hint: "Train protection, interlockings, signal reliability" },
  { key: "track", label: "Track", hint: "Rails, points, overhead wiring" },
  { key: "fleet", label: "Fleet", hint: "Condition and reliability of trains" },
  { key: "crew", label: "Crews", hint: "Drivers and guards available" },
  { key: "culture", label: "Safety culture", hint: "Whether safety is practice or paperwork" },
];

const tone = (v: number) => (v < 35 ? "bad" : v < 60 ? "mid" : "good");
const money = (v: number) => `${v < 0 ? "-" : ""}$${Math.abs(Math.round(v))}M`;

export interface ShellProps {
  game: GameState;
  screen: ScreenId;
  setScreen: (s: ScreenId) => void;
  result: LastResult | null;
  skipped: number;
  onContinue: () => void;
  onChoose: (i: number) => void;
  onAcknowledge: () => void;
  onContract: (renew: boolean) => void;
  onDismissResult: () => void;
  onPolicies: (p: Partial<Policies>) => void;
  onRename: (id: string, name: string) => void;
  onSearch: (r: Role) => void;
  onHire: (r: Role, id: string) => void;
  onSack: (r: Role) => void;
  onRead: (id?: number) => void;
  onQuit: () => void;
  onNewGame: () => void;
  onLoad: (s: GameState) => void;
  onLineWork: (line: string, w: LineWork) => void;
  onBuild: (id: FacilityId) => void;
  onResearch: (id: string) => void;
  onPeople: (a: PeopleAction) => void;
  peopleMessage: string;
  onPress: (tones: PressTone[]) => void;
  onSaveDesign: (d: TrainDesign) => void;
  onDeleteDesign: (id: string) => void;
  onOrderFleet: (id: string, cars: number, replace?: string) => void;
}

export function Shell(p: ShellProps) {
  const s = p.game;
  const b = budget(s);
  const pending = s.queue.length > 0;
  const unread = s.inbox.filter((m) => !m.read).length + (pending ? 1 : 0);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand"><span className="logo-mark small">C</span> CityRail</div>
        <div className="date">{formatDate(s.date, true)}</div>
        <div className="top-figs">
          <span>{s.government.party} govt</span>
          <span>Cash <b className={s.cash < 0 ? "neg" : ""}>{money(s.cash)}</b> <small>{b.net >= 0 ? "+" : ""}{b.net}/mo</small></span>
          <span>Board <b>{Math.round(s.board.confidence)}</b></span>
        </div>
        <div className="menu">
          <button onClick={() => exportSave(s)} title="Download a save file">Export</button>
          <button onClick={() => fileRef.current?.click()} title="Load a save file">Import</button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) { try { p.onLoad(await importSave(f)); } catch { alert("That file isn't a CityRail save."); } }
          }} />
          <button onClick={p.onQuit}>Menu</button>
        </div>
        <button
          className={`continue ${pending || p.result ? "respond" : ""}`}
          disabled={s.over}
          onClick={() => (pending || p.result ? p.setScreen("inbox") : p.onContinue())}
        >
          {s.over ? "Game over" : pending || p.result ? "Respond ›" : "Continue ›"}
        </button>
      </header>

      <nav className="sidebar">
        {NAV.map((n) => (
          <button key={n.id} className={p.screen === n.id ? "active" : ""} onClick={() => p.setScreen(n.id)}>
            <span className="icon">{n.icon}</span>
            <span className="label">{n.label}</span>
            {n.id === "inbox" && unread > 0 && <span className="badge">{unread}</span>}
            {n.id === "staff" && ROLES.some((r) => !s.staff[r]) && <span className="badge warn">!</span>}
          </button>
        ))}
        <div className="ceo-mini">
          <strong>{s.ceo.name}</strong>
          <span>{TRAITS[s.ceo.background]?.name}</span>
          <span>{TRAITS[s.ceo.character]?.name}</span>
        </div>
      </nav>

      <section className="stats">
        {HEADLINE.map(({ key, label }) => {
          const v = s.stats[key];
          const prev = s.history.length > 1 ? s.history[s.history.length - 2][key] : v;
          const dlt = v - prev;
          return (
            <div key={key} className={`stat ${tone(v)}`}>
              <div className="stat-label">{label}</div>
              <div className="stat-value">
                {Math.round(v)}
                {Math.abs(dlt) >= 0.5 && <span className={`delta ${dlt > 0 ? "up" : "down"}`}>{dlt > 0 ? "▲" : "▼"}</span>}
              </div>
              <Bar value={v} tone={tone(v)} />
              <Sparkline values={s.history.map((h) => h[key])} />
            </div>
          );
        })}
      </section>

      <main className="content">
        {p.screen === "home" && <Home {...p} />}
        {p.screen === "inbox" && <Inbox {...p} />}
        {p.screen === "staff" && <StaffScreen game={s} onSearch={p.onSearch} onHire={p.onHire} onSack={p.onSack} />}
        {p.screen === "network" && <LinesPanel game={s} onWork={p.onLineWork} />}
        {p.screen === "ops" && <Network {...p} />}
        {p.screen === "hq" && <HQScreen game={s} onBuild={p.onBuild} onResearch={p.onResearch} />}
        {p.screen === "people" && <StakeholdersScreen game={s} onAction={p.onPeople} lastMessage={p.peopleMessage} />}
        {p.screen === "fleet" && <Fleet {...p} />}
        {p.screen === "designer" && <DesignerScreen game={s} onSave={p.onSaveDesign} onDelete={p.onDeleteDesign} onOrder={p.onOrderFleet} />}
        {p.screen === "projects" && <Projects game={s} />}
        {p.screen === "finances" && <Finances game={s} />}
        {p.screen === "board" && <Board game={s} />}
      </main>
    </div>
  );
}

// ---------- Home ----------

function upcoming(s: GameState): { date: GameDate; text: string }[] {
  const items: { date: GameDate; text: string }[] = [];
  const nextJan = d(s.date.month === 1 ? s.date.year + 1 : s.date.year + 1, 1);
  items.push({ date: nextJan, text: "Annual audit and Board review" });
  if (s.mode === "realist") {
    const el = ELECTIONS.find((e) => monthIndex(e.date) > monthIndex(s.date));
    if (el) items.push({ date: el.date, text: "NSW state election" });
  }
  for (const pr of s.projects) items.push({ date: addMonths(s.date, pr.monthsLeft), text: `${pr.name} due` });
  for (const r of ROLES) {
    const st = s.staff[r];
    if (st && monthsBetween(s.date, st.contractUntil) <= 12) items.push({ date: st.contractUntil, text: `${st.name}'s contract ends` });
  }
  items.push({ date: s.endDate, text: s.endDate.year >= 2026 ? "End of tenure" : "Interim review (end of this version)" });
  return items.filter((i) => monthIndex(i.date) <= monthIndex(s.endDate)).sort((a, b) => monthIndex(a.date) - monthIndex(b.date)).slice(0, 7);
}

function Home(p: ShellProps) {
  const s = p.game;
  const sc = score(s);
  return (
    <div className="screen home">
      <div className="col">
        <div className="panel">
          <h2>Situation</h2>
          {s.queue.length || p.result ? (
            <div className="callout">
              <strong>A decision is waiting for you.</strong>
              <button className="primary" onClick={() => p.setScreen("inbox")}>Open inbox</button>
            </div>
          ) : (
            <div className="callout calm">
              <span>{p.skipped > 1 ? `${p.skipped} months passed quietly.` : "Nothing urgent on your desk."} Adjust policies or staff, then press Continue.</span>
              <button className="primary" onClick={p.onContinue}>Continue ›</button>
            </div>
          )}
          <LineChart data={s.history} series={HEADLINE.map((h) => ({ label: h.label, key: h.key, color: h.color }))} min={0} max={100} />
        </div>
        <div className="panel">
          <h2>News</h2>
          <ul className="news">
            {s.news.slice(0, 8).map((n, i) => <li key={i} className={n.tone}><span className="when">{formatDate(n.date)}</span> {n.text}</li>)}
          </ul>
        </div>
      </div>
      <div className="col">
        <div className="panel">
          <h2>Board objectives {s.date.year}</h2>
          <ObjectiveList game={s} />
          <div className="confidence">
            <span>Board confidence</span>
            <Bar value={s.board.confidence} tone={tone(s.board.confidence)} />
            <strong>{Math.round(s.board.confidence)}</strong>
          </div>
          <h2>Projected rating</h2>
          <p className="rating-line"><strong>{sc.total}</strong> · {sc.tier.name}</p>
        </div>
        <div className="panel">
          <h2>Calendar</h2>
          <ul className="calendar">
            {upcoming(s).map((u, i) => <li key={i}><span className="when">{formatDate(u.date)}</span>{u.text}</li>)}
          </ul>
          <h2>Latest mail</h2>
          <ul className="mini-mail">
            {s.inbox.slice(0, 4).map((m) => (
              <li key={m.id} className={m.read ? "" : "unread"} onClick={() => p.setScreen("inbox")}>
                <span className="subj">{m.subject}</span><span className="muted small">{m.from}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function ObjectiveList({ game: s }: { game: GameState }) {
  return (
    <ul className="objectives live">
      {s.board.objectives.map((o) => {
        const v = metricValue(s, o.metric);
        const ok = v >= o.target;
        return (
          <li key={o.id} className={ok ? "met" : "failed"}>
            <span className="obj-mark">{ok ? "✔" : "…"}</span> {o.text}
            <span className="muted small"> (now {Math.round(v)}{o.metric === "otp" ? "%" : o.metric === "cash" ? "M" : ""})</span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Inbox ----------

function Inbox(p: ShellProps) {
  const s = p.game;
  const [open, setOpen] = useState<number | null>(null);
  const top = s.queue[0];
  const msg = s.inbox.find((m) => m.id === open);
  return (
    <div className="screen inbox">
      <div className="panel mail-list">
        <div className="row spread"><h2>Inbox</h2><button className="link small" onClick={() => p.onRead()}>Mark all read</button></div>
        <ul>
          {(top || p.result) && (
            <li className={`pending ${open === null ? "active" : ""}`} onClick={() => setOpen(null)}>
              <span className="subj">⚑ Needs your decision</span>
              <span className="muted small">{s.queue.length} waiting</span>
            </li>
          )}
          {s.inbox.map((m) => (
            <li key={m.id} className={`${m.read ? "" : "unread"} ${open === m.id ? "active" : ""} ${m.tone ?? ""}`}
              onClick={() => { setOpen(m.id); if (!m.read) p.onRead(m.id); }}>
              <span className="subj">{m.subject}</span>
              <span className="muted small">{m.from} · {formatDate(m.date)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mail-view">
        {open === null || !msg ? (
          p.result ? (
            <ResultView result={p.result} onDone={p.onDismissResult} />
          ) : top ? (
            <InterruptView game={s} interrupt={top} onChoose={p.onChoose} onAcknowledge={p.onAcknowledge}
              onNewGame={p.onNewGame} onContract={p.onContract} onPress={p.onPress} />
          ) : (
            <div className="card idle">
              <h2>All caught up</h2>
              <p>No decisions are waiting. Press Continue to move on to the next one.</p>
              <button className="primary big" onClick={p.onContinue}>Continue ›</button>
            </div>
          )
        ) : (
          <article className="card mail">
            <div className="mail-head"><span className="from">From: {msg.from}</span><span className="kicker">{formatDate(msg.date, true)}</span></div>
            <h2>{msg.subject}</h2>
            {msg.body.split("\n").map((line, i) => <p key={i}>{line}</p>)}
            <button onClick={() => setOpen(null)}>Back</button>
          </article>
        )}
      </div>
    </div>
  );
}

// ---------- Network ----------

function Network(p: ShellProps) {
  const s = p.game;
  const eq = equilibrium(s);
  return (
    <div className="screen two">
      <div className="panel">
        <h2>Network condition</h2>
        <table className="table">
          <thead><tr><th>System</th><th>Condition</th><th>Trend</th></tr></thead>
          <tbody>
            {SYSTEMS.map(({ key, label, hint }) => {
              const v = s.systems[key];
              const target = key === "culture" ? v : eq[key as keyof typeof eq];
              return (
                <tr key={key} title={hint}>
                  <td>{label}<div className="muted small">{hint}</div></td>
                  <td><span className={`band band-${band(v).toLowerCase()}`}>{band(v)}</span></td>
                  <td>{target > v + 2 ? "Improving" : target < v - 2 ? "Wearing down" : "Steady"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h2>On-time running: {Math.round(otp(s))}%</h2>
        <LineChart data={s.history} series={[{ label: "On-time running %", key: "otp", color: "#46c27c" }]} min={40} max={100} height={130} />
      </div>
      <div className="panel">
        <h2>Standing policies</h2>
        <p className="muted small">Like tactics: set them once and they shape every month until you change them.</p>
        <PolicySelect label="Maintenance" value={s.policies.maintenance}
          options={[["lean", "Lean (saves $5M/mo, track wears down)"], ["standard", "Standard"], ["intensive", "Intensive (+$6M/mo, track holds up)"]]}
          onChange={(v) => p.onPolicies({ maintenance: v as Policies["maintenance"] })} />
        <PolicySelect label="Recruitment" value={s.policies.recruitment}
          options={[["freeze", "Freeze (saves $1.5M/mo, crews shrink)"], ["steady", "Steady"], ["expand", "Expand (+$3M/mo, crews grow)"]]}
          onChange={(v) => p.onPolicies({ recruitment: v as Policies["recruitment"] })} />
        <PolicySelect label="Fares" value={s.policies.fares}
          options={[["freeze", "Freeze (popular, less revenue)"], ["cpi", "Rise with inflation"], ["above", "Above inflation (more revenue, less trust)"]]}
          onChange={(v) => p.onPolicies({ fares: v as Policies["fares"] })} />
        <h2>Standards</h2>
        <ul className="plain">
          <li>Standard gauge (1435 mm)</li>
          <li>1500 V DC overhead</li>
          <li>Train protection: {s.flags.atp ? String(s.flags.atp).toUpperCase() : "none"}</li>
          <li>Timetable: {s.flags.reliabilityTimetable ? "reliability timetable" : "legacy timetable"}</li>
        </ul>
      </div>
    </div>
  );
}

function PolicySelect({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (v: string) => void;
}) {
  return (
    <label className="policy">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

// ---------- Fleet ----------

function Fleet(p: ShellProps) {
  const s = p.game;
  return (
    <div className="screen">
      <div className="panel">
        <h2>Fleet roster</h2>
        <table className="table">
          <thead><tr><th>Class</th><th>Maker family</th><th>Cars</th><th>Age</th><th>Role</th></tr></thead>
          <tbody>
            {s.fleet.map((f) => (
              <tr key={f.id}>
                <td><FleetName name={f.name} model={f.model} onRename={(n) => p.onRename(f.id, n)} /></td>
                <td>{f.family}</td><td>{f.cars}</td><td>{s.date.year - f.builtYear}</td><td>{f.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          {s.fleet.reduce((n, f) => n + f.cars, 0)} cars, {fleetFamilies(s).length} manufacturer families, average age {fleetAverageAge(s).toFixed(0)} years.{" "}
          {zooPenalty(s) > 0 ? `Zoo fleet penalty: $${zooPenalty(s)}M a month in extra maintenance.` : "Fleet harmony is good."}
        </p>
      </div>
    </div>
  );
}

/** Train class name with an inline rename. Clearing the box restores the real model name. */
function FleetName({ name, model, onRename }: { name: string; model?: string; onRename: (n: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  if (editing) {
    return (
      <form className="rename" onSubmit={(e) => { e.preventDefault(); onRename(draft); setEditing(false); }}>
        <input autoFocus value={draft} maxLength={60} placeholder={model ?? name} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit">Save</button>
        <button type="button" onClick={() => setEditing(false)}>Cancel</button>
      </form>
    );
  }
  return (
    <span className="fleet-name">
      {name}
      {model && model !== name && <span className="muted small"> ({model})</span>}
      <button className="link small" title="Rename this class" onClick={() => { setDraft(name); setEditing(true); }}>Rename</button>
    </span>
  );
}

// ---------- Projects ----------

function Projects({ game: s }: { game: GameState }) {
  return (
    <div className="screen two">
      <div className="panel">
        <h2>Active projects</h2>
        {s.projects.length === 0 && <p className="muted">No active projects. They start from decisions and tenders.</p>}
        <ul className="projects">
          {s.projects.map((pr) => {
            const done = (pr.monthsTotal - pr.monthsLeft) / pr.monthsTotal;
            return (
              <li key={pr.id}>
                <div className="row spread"><span className="proj-name">{pr.name}</span><span>{Math.round(done * 100)}%</span></div>
                <Bar value={done * 100} tone={pr.delays > 2 ? "mid" : "good"} />
                <div className="muted small">
                  Started {formatDate(pr.startedOn)} · {pr.monthsLeft} month{pr.monthsLeft === 1 ? "" : "s"} left · ${pr.monthlyCost}M a month
                  {pr.delays ? ` · ${pr.delays} month${pr.delays === 1 ? "" : "s"} late` : ""}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="muted small">Your Chief Engineer's ability changes how often projects slip.</p>
      </div>
      <div className="panel">
        <h2>Completed</h2>
        {s.completedProjects.length === 0 && <p className="muted">Nothing finished yet.</p>}
        <ul className="plain">
          {s.completedProjects.map((c) => <li key={c.id}>{c.name} <span className="muted">{formatDate(c.date)}{c.legacy ? ` · legacy +${c.legacy}` : ""}</span></li>)}
        </ul>
      </div>
    </div>
  );
}

// ---------- Finances ----------

function Finances({ game: s }: { game: GameState }) {
  const b = budget(s);
  const rows: [string, number][] = [
    ["Fares", b.fares], ["Government operating subsidy", b.subsidy], ["Staff (incl. overtime and executives)", -b.staff],
    ["Maintenance", -b.maintenance], ["Zoo fleet penalty", -b.zoo], ["Projects", -b.projects], ["Extra peak services", -b.services],
    ["HQ facility upkeep", -b.facilities], ["Research savings and licences", b.research], ["CFO efficiency", b.efficiency],
  ];
  return (
    <div className="screen two">
      <div className="panel">
        <h2>Monthly budget</h2>
        <table className="table budget">
          <tbody>
            {rows.map(([l, v]) => <tr key={l}><td>{l}</td><td className={v < 0 ? "neg" : ""}>{v >= 0 ? "+" : "-"}${Math.abs(v).toFixed(1)}M</td></tr>)}
            <tr className="total"><td>Net per month</td><td className={b.net < 0 ? "neg" : ""}>{money(b.net)}</td></tr>
          </tbody>
        </table>
        <p className="muted small">Every January Treasury adds a capital grant; last one ${String(s.flags.lastGrant ?? "-")}M. It grows with Government Confidence.</p>
      </div>
      <div className="panel">
        <h2>Cash reserve</h2>
        <LineChart data={s.history} series={[{ label: "Cash $M", key: "cash", color: "#f2b705" }]} height={180} />
      </div>
    </div>
  );
}

// ---------- Board ----------

function Board({ game: s }: { game: GameState }) {
  return (
    <div className="screen two">
      <div className="panel">
        <h2>Objectives for {s.date.year}</h2>
        <ObjectiveList game={s} />
        <div className="confidence">
          <span>Board confidence</span>
          <Bar value={s.board.confidence} tone={tone(s.board.confidence)} />
          <strong>{Math.round(s.board.confidence)}</strong>
        </div>
        <p className="muted small">
          Objectives are reviewed every January: +9 confidence for each met, -11 for each missed. Below 12 you are sacked.
          Confidence also drifts with Government Confidence, Trust and Safety.
        </p>
      </div>
      <div className="panel">
        <h2>Last review</h2>
        {s.board.lastReview.length === 0 ? <p className="muted">Your first review is in January.</p> : (
          <ul className="objectives">
            {s.board.lastReview.map((o) => <li key={o.id} className={o.result}><span className="obj-mark">{o.result === "met" ? "✔" : "✘"}</span> {o.text}</li>)}
          </ul>
        )}
        <h2>Your executive team</h2>
        <ul className="plain">
          {ROLES.map((r) => {
            const st = s.staff[r];
            return <li key={r}>{ROLE_INFO[r].title}: {st ? <>{st.name} <span className="stars">{stars(rating(st))}</span></> : <span className="vacant-tag">VACANT</span>}</li>;
          })}
        </ul>
      </div>
    </div>
  );
}
