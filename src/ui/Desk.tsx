import { useRef, useState } from "react";
import { formatDate } from "../engine/dates";
import { band } from "../engine/effects";
import { budget, fleetAverageAge, fleetFamilies, otp, zooPenalty } from "../engine/sim";
import { TRAITS } from "../content/traits";
import type { GameState, HeadlineStat, Policies, SystemStat } from "../engine/types";
import type { LastResult } from "./App";
import { InterruptView, ResultView } from "./Cards";
import { Sparkline } from "./Sparkline";
import { exportSave, importSave } from "./storage";

const HEADLINE: { key: HeadlineStat; label: string }[] = [
  { key: "safety", label: "Safety" },
  { key: "trust", label: "Public Trust" },
  { key: "morale", label: "Morale" },
  { key: "govt", label: "Govt Confidence" },
];

const SYSTEMS: { key: SystemStat; label: string; hint: string }[] = [
  { key: "signalling", label: "Signalling", hint: "Train protection, interlockings, signal reliability" },
  { key: "track", label: "Track", hint: "Rails, points, overhead wiring" },
  { key: "fleet", label: "Fleet", hint: "Condition and reliability of trains" },
  { key: "crew", label: "Crews", hint: "Drivers and guards available" },
  { key: "culture", label: "Safety culture", hint: "Whether safety is practice or paperwork" },
];

function statTone(v: number) {
  return v < 35 ? "bad" : v < 60 ? "mid" : "good";
}

function Money({ v }: { v: number }) {
  return <span className={v < 0 ? "neg" : ""}>{v < 0 ? "-" : ""}${Math.abs(Math.round(v))}M</span>;
}

interface Props {
  game: GameState;
  result: LastResult | null;
  skipped: number;
  onContinue: () => void;
  onChoose: (i: number) => void;
  onAcknowledge: () => void;
  onDismissResult: () => void;
  onPolicies: (p: Partial<Policies>) => void;
  onQuit: () => void;
  onNewGame: () => void;
  onLoad: (s: GameState) => void;
  onRename: (id: string, name: string) => void;
}

export function Desk(p: Props) {
  const { game: s } = p;
  const b = budget(s);
  const top = s.queue[0];
  const [tab, setTab] = useState<"news" | "fleet" | "budget">("news");
  const fileRef = useRef<HTMLInputElement>(null);
  const prev = s.history.length > 1 ? s.history[s.history.length - 2] : undefined;

  return (
    <div className="desk">
      <header className="topbar">
        <div className="brand"><span className="logo-mark small">C</span> CityRail</div>
        <div className="date">{formatDate(s.date, true)}</div>
        <div className="gov">{s.government.party} government</div>
        <div className="cash">Cash <Money v={s.cash} /> <small>({b.net >= 0 ? "+" : ""}{b.net}/mo)</small></div>
        <div className="menu">
          <button onClick={() => exportSave(s)} title="Download a save file">Export</button>
          <button onClick={() => fileRef.current?.click()} title="Load a save file">Import</button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) { try { p.onLoad(await importSave(f)); } catch { alert("That file isn't a CityRail save."); } }
          }} />
          <button onClick={p.onQuit}>Menu</button>
        </div>
      </header>

      <section className="stats">
        {HEADLINE.map(({ key, label }) => {
          const v = s.stats[key];
          const d = prev ? v - prev[key] : 0;
          return (
            <div key={key} className={`stat ${statTone(v)}`}>
              <div className="stat-label">{label}</div>
              <div className="stat-value">
                {Math.round(v)}
                {Math.abs(d) >= 0.5 && <span className={`delta ${d > 0 ? "up" : "down"}`}>{d > 0 ? "▲" : "▼"}</span>}
              </div>
              <div className="meter"><div style={{ width: `${v}%` }} /></div>
              <Sparkline values={s.history.map((h) => h[key])} />
            </div>
          );
        })}
      </section>

      <main className="columns">
        <aside className="panel network">
          <h2>Network</h2>
          <ul className="systems">
            {SYSTEMS.map(({ key, label, hint }) => (
              <li key={key} title={hint}>
                <span>{label}</span>
                <span className={`band band-${band(s.systems[key]).toLowerCase()}`}>{band(s.systems[key])}</span>
              </li>
            ))}
            <li className="otp">
              <span>On-time running</span>
              <strong>{Math.round(otp(s))}%</strong>
            </li>
          </ul>
          <Sparkline values={s.history.map((h) => h.otp)} min={40} max={100} width={200} height={34} />
          <h2>Your CEO</h2>
          <p className="ceo">
            <strong>{s.ceo.name}</strong><br />
            {TRAITS[s.ceo.background]?.name} · {TRAITS[s.ceo.character]?.name}
          </p>
        </aside>

        <section className="centre">
          {p.result ? (
            <ResultView result={p.result} onDone={p.onDismissResult} />
          ) : top ? (
            <InterruptView game={s} interrupt={top} onChoose={p.onChoose} onAcknowledge={p.onAcknowledge} onNewGame={p.onNewGame} />
          ) : (
            <div className="card idle">
              <h2>Nothing needs you right now</h2>
              {p.skipped > 1 && <p className="muted">{p.skipped} months passed. Check the news feed for what happened.</p>}
              <p>Adjust your standing policies if you like, then press Continue. The months roll on until the next decision.</p>
              <button className="primary big" onClick={p.onContinue}>Continue &rsaquo;</button>
            </div>
          )}

          <div className="tabs">
            {(["news", "fleet", "budget"] as const).map((t) => (
              <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                {t === "news" ? "News" : t === "fleet" ? "Fleet" : "Budget"}
              </button>
            ))}
          </div>
          <div className="panel tab-body">
            {tab === "news" && (
              <ul className="news">
                {s.news.slice(0, 30).map((n, i) => (
                  <li key={i} className={n.tone}><span className="when">{formatDate(n.date)}</span> {n.text}</li>
                ))}
              </ul>
            )}
            {tab === "fleet" && (
              <>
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
                  {fleetFamilies(s).length} manufacturer families, average age {fleetAverageAge(s).toFixed(0)} years.{" "}
                  {zooPenalty(s) > 0 ? `Zoo fleet penalty: $${zooPenalty(s)}M a month in extra maintenance.` : "Fleet harmony is good."}
                </p>
              </>
            )}
            {tab === "budget" && (
              <table className="table budget">
                <tbody>
                  <tr><td>Fares</td><td>+${b.fares}M</td></tr>
                  <tr><td>Government operating subsidy</td><td>+${b.subsidy}M</td></tr>
                  <tr><td>Staff (incl. overtime)</td><td>-${b.staff}M</td></tr>
                  <tr><td>Maintenance</td><td>-${b.maintenance}M</td></tr>
                  <tr><td>Zoo fleet penalty</td><td>-${b.zoo}M</td></tr>
                  <tr><td>Projects</td><td>-${b.projects}M</td></tr>
                  <tr className="total"><td>Net per month</td><td><Money v={b.net} /></td></tr>
                </tbody>
              </table>
            )}
          </div>
        </section>

        <aside className="panel right">
          <h2>Standing policies</h2>
          <PolicySelect label="Maintenance" value={s.policies.maintenance}
            options={[["lean", "Lean (saves $5M/mo)"], ["standard", "Standard"], ["intensive", "Intensive (+$6M/mo)"]]}
            onChange={(v) => p.onPolicies({ maintenance: v as Policies["maintenance"] })} />
          <PolicySelect label="Recruitment" value={s.policies.recruitment}
            options={[["freeze", "Freeze (saves $1.5M/mo)"], ["steady", "Steady"], ["expand", "Expand (+$3M/mo)"]]}
            onChange={(v) => p.onPolicies({ recruitment: v as Policies["recruitment"] })} />
          <PolicySelect label="Fares" value={s.policies.fares}
            options={[["freeze", "Freeze"], ["cpi", "Rise with inflation"], ["above", "Above inflation"]]}
            onChange={(v) => p.onPolicies({ fares: v as Policies["fares"] })} />

          <h2>Projects</h2>
          {s.projects.length === 0 && <p className="muted">No active projects.</p>}
          <ul className="projects">
            {s.projects.map((pr) => {
              const done = (pr.monthsTotal - pr.monthsLeft) / pr.monthsTotal;
              return (
                <li key={pr.id}>
                  <div className="proj-name">{pr.name}</div>
                  <div className="meter thin"><div style={{ width: `${done * 100}%` }} /></div>
                  <div className="muted small">
                    {pr.monthsLeft} month{pr.monthsLeft === 1 ? "" : "s"} left · ${pr.monthlyCost}M/mo{pr.delays ? ` · ${pr.delays} month${pr.delays === 1 ? "" : "s"} late` : ""}
                  </div>
                </li>
              );
            })}
          </ul>
          {s.completedProjects.length > 0 && (
            <>
              <h2>Completed</h2>
              <ul className="done">
                {s.completedProjects.map((c) => <li key={c.id}>{c.name} <span className="muted">{formatDate(c.date)}</span></li>)}
              </ul>
            </>
          )}
        </aside>
      </main>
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
