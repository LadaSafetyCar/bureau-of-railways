// The management screens: timetable and maintenance (Operations), crews and pay talks (Workforce),
// spending dials (Finances) and delegation (Staff). Each one previews its effect before you commit,
// like a Motorsport Manager setup screen.
import { useEffect, useState } from "react";
import { formatDate, monthIndex } from "../engine/dates";
import { REMIT_INFO, REMITS, STANCES } from "../engine/delegation";
import { forecast, type Forecast } from "../engine/forecast";
import { acceptChance, defaultOffer, irAdvice, OFFER_LIMITS, offerCost, WAGES_POLICY } from "../engine/negotiation";
import { DIALS, trainingMonths } from "../engine/plan";
import { rating, ROLE_INFO, stars } from "../engine/staff";
import type { Delegation, GameState, Offer, OpsPlan, Remit, Stance } from "../engine/types";

type Keys = (keyof OpsPlan)[];

export const OPS_DIALS: Keys = ["serviceLevel", "recovery", "infraBudget", "fleetBudget", "possessions"];
export const WORKFORCE_DIALS: Keys = ["intake", "overtimeCap", "training"];
export const BUDGET_DIALS: Keys = ["safetyBudget", "customerBudget", "fareChange"];

/** A local draft of the plan that resets whenever the saved plan changes. */
function useDraft(game: GameState) {
  const [draft, setDraft] = useState<OpsPlan>(game.plan);
  const key = JSON.stringify(game.plan);
  useEffect(() => setDraft(game.plan), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(draft) !== key;
  return { draft, setDraft, dirty };
}

function fmt(k: keyof OpsPlan, v: number) {
  const d = DIALS[k];
  if (d.unit === "$M/mo") return `$${v}M/mo`;
  if (k === "fareChange") return `${v > 0 ? "+" : ""}${v}%`;
  return `${v}${d.unit.startsWith("%") ? "%" : ` ${d.unit}`}`;
}

function Dial({ k, value, saved, onChange }: { k: keyof OpsPlan; value: number; saved: number; onChange: (v: number) => void }) {
  const d = DIALS[k];
  const pct = (x: number) => ((x - d.min) / (d.max - d.min)) * 100;
  return (
    <div className="dial">
      <div className="dial-head">
        <span className="dial-label">{d.label}</span>
        <span className={`dial-value ${value !== saved ? "changed" : ""}`}>
          {fmt(k, value)}
          {value !== saved && <span className="muted small"> (was {fmt(k, saved)})</span>}
        </span>
      </div>
      <div className="dial-track">
        <input type="range" min={d.min} max={d.max} step={d.step} value={value}
          aria-label={d.label} onChange={(e) => onChange(Number(e.target.value))} />
        <span className="dial-saved" style={{ left: `${pct(saved)}%` }} title="Current setting" />
      </div>
      <div className="muted small">{d.hint}</div>
    </div>
  );
}

function Delta({ now, next, unit = "", invert = false, digits = 0 }: { now: number; next: number; unit?: string; invert?: boolean; digits?: number }) {
  const diff = next - now;
  const shown = Math.abs(diff) < Math.pow(10, -digits) / 2 ? 0 : diff;
  const good = invert ? shown < 0 : shown > 0;
  return (
    <span className="fc-val">
      {next.toFixed(digits)}{unit}
      {shown !== 0 && <span className={`fc-delta ${good ? "up" : "down"}`}>{shown > 0 ? "▲" : "▼"}{Math.abs(shown).toFixed(digits)}</span>}
    </span>
  );
}

function ForecastPanel({ now, next, rows }: { now: Forecast; next: Forecast; rows: ("otp" | "net" | "crews" | "systems" | "targets")[] }) {
  return (
    <div className="forecast">
      <h2>Forecast</h2>
      <table className="table fc">
        <tbody>
          {rows.includes("otp") && <>
            <tr><td>On-time running next month</td><td><Delta now={now.otp} next={next.otp} unit="%" digits={1} /></td></tr>
            <tr><td>On-time running once settled</td><td><Delta now={now.otpSettled} next={next.otpSettled} unit="%" digits={1} /></td></tr>
          </>}
          {rows.includes("net") && <tr><td>Operating result per month</td><td><Delta now={now.net} next={next.net} unit="M" digits={1} /></td></tr>}
          {rows.includes("crews") && <>
            <tr><td>Roster coverage</td><td><Delta now={now.coverage} next={next.coverage} unit="%" /></td></tr>
            <tr><td>Fatigue (settles toward)</td><td><Delta now={now.fatigue} next={next.fatigue} invert /></td></tr>
          </>}
          {rows.includes("systems") && (["track", "signalling", "fleet", "crew"] as const).map((k) => (
            <tr key={k}>
              <td>{k === "crew" ? "Crews" : k[0].toUpperCase() + k.slice(1)} settles at</td>
              <td>
                <span className={`band band-${next.equilibrium[k].band.toLowerCase()}`}>{next.equilibrium[k].band}</span>{" "}
                <Delta now={now.equilibrium[k].value} next={next.equilibrium[k].value} />
              </td>
            </tr>
          ))}
          {rows.includes("targets") && <>
            <tr><td>Safety heading toward</td><td><Delta now={now.targets.safety} next={next.targets.safety} /></td></tr>
            <tr><td>Public Trust heading toward</td><td><Delta now={now.targets.trust} next={next.targets.trust} /></td></tr>
            <tr><td>Morale heading toward</td><td><Delta now={now.targets.morale} next={next.targets.morale} /></td></tr>
          </>}
        </tbody>
      </table>
      <p className="muted small">Stats move about 5% of the way toward where they are heading each month; network systems 2-3%.</p>
    </div>
  );
}

function PlanEditor({ game, keys, onPlan, rows, title, intro }: {
  game: GameState; keys: Keys; onPlan: (p: Partial<OpsPlan>) => void;
  rows: ("otp" | "net" | "crews" | "systems" | "targets")[]; title: string; intro: string;
}) {
  const { draft, setDraft, dirty } = useDraft(game);
  const now = forecast(game);
  const next = forecast(game, draft);
  return (
    <div className="plan-editor">
      <div className="panel">
        <div className="row spread"><h2>{title}</h2>{dirty && <span className="unsaved">Unsaved changes</span>}</div>
        <p className="muted small">{intro}</p>
        {keys.map((k) => (
          <Dial key={k} k={k} value={draft[k]} saved={game.plan[k]} onChange={(v) => setDraft({ ...draft, [k]: v })} />
        ))}
        <div className="row">
          <button className="primary" disabled={!dirty} onClick={() => onPlan(Object.fromEntries(keys.map((k) => [k, draft[k]])))}>Apply plan</button>
          <button disabled={!dirty} onClick={() => setDraft(game.plan)}>Reset</button>
        </div>
      </div>
      <div className="panel"><ForecastPanel now={now} next={next} rows={rows} /></div>
    </div>
  );
}

// ---------- Operations ----------

export function OperationsScreen({ game, onPlan }: { game: GameState; onPlan: (p: Partial<OpsPlan>) => void }) {
  return (
    <div className="screen">
      <PlanEditor game={game} keys={OPS_DIALS} onPlan={onPlan} rows={["otp", "net", "systems", "targets"]}
        title="Timetable and maintenance plan"
        intro="How many trains you run, how much slack is in the timetable, and what you spend keeping the network up. Changes take effect from next month; the network takes years to settle where your plan holds it." />
    </div>
  );
}

// ---------- Workforce ----------

export function WorkforceScreen({ game, onPlan, onOffer, offerMessage }: {
  game: GameState; onPlan: (p: Partial<OpsPlan>) => void; onOffer: (o: Offer) => void; offerMessage: string;
}) {
  const w = game.workforce;
  const f = forecast(game);
  const now = monthIndex(game.date);
  const pipeline = [...w.pipeline].sort((a, b) => a.ready - b.ready);
  const max = Math.max(1, ...pipeline.map((t) => t.n));
  return (
    <div className="screen">
      <div className="panel workforce-summary">
        <div className="figs">
          <div><span className="muted small">Qualified crews</span><strong>{w.crews.toLocaleString()}</strong></div>
          <div><span className="muted small">Needed by timetable</span><strong>{f.crewsRequired.toLocaleString()}</strong></div>
          <div><span className="muted small">On the roster (incl. overtime)</span><strong>{f.crewsAvailable.toLocaleString()}</strong></div>
          <div><span className="muted small">Roster coverage</span><strong className={f.coverage < 100 ? "neg" : ""}>{Math.round(f.coverage)}%</strong></div>
          <div><span className="muted small">Fatigue</span><strong className={w.fatigue > 60 ? "neg" : ""}>{Math.round(w.fatigue)}</strong></div>
          <div><span className="muted small">Trainees in pipeline</span><strong>{pipeline.reduce((n, t) => n + t.n, 0)}</strong></div>
        </div>
        <div className="pipeline" title="Trainees qualifying each month">
          {pipeline.length === 0 ? <span className="muted small">No trainees in the pipeline. Training takes {trainingMonths(game)} months.</span> :
            pipeline.map((t) => (
              <div key={t.ready} className="pipe-bar" style={{ height: `${(t.n / max) * 100}%` }} title={`${t.n} qualify in ${t.ready - now} months`} />
            ))}
        </div>
        <div className="muted small">Trainees qualifying over the next {trainingMonths(game)} months →</div>
      </div>
      <PlanEditor game={game} keys={WORKFORCE_DIALS} onPlan={onPlan} rows={["crews", "net", "otp", "targets"]}
        title="Crewing plan"
        intro="Crews leave every month (more when morale is low or they're exhausted). Trainees take about a year to qualify. Overtime bridges the gap at a price." />
      <BargainingTable game={game} onOffer={onOffer} message={offerMessage} />
    </div>
  );
}

function BargainingTable({ game, onOffer, message }: { game: GameState; onOffer: (o: Offer) => void; message: string }) {
  const n = game.negotiation;
  const [offer, setOffer] = useState<Offer>(() => defaultOffer(game));
  const opened = n ? monthIndex(n.opened) : -1;
  useEffect(() => setOffer(defaultOffer(game)), [opened]); // eslint-disable-line react-hooks/exhaustive-deps
  const deal = game.deals[0];
  if (!n) {
    return (
      <div className="panel">
        <h2>Bargaining table</h2>
        {message && <p className="callout calm">{message}</p>}
        <p className="muted">No talks are open.</p>
        {deal && <p>Current agreement: {deal.offer.wage}% a year to {deal.untilYear}{deal.offer.fatigueLimits ? ", with fatigue limits" : ""}{deal.offer.flexibility ? `, ${deal.offer.flexibility === 2 ? "full" : "some"} rostering flexibility` : ""}.</p>}
        <p className="muted small">The next enterprise agreement opens when this one runs out. A furious union can also walk out over conditions at any time.</p>
      </div>
    );
  }
  const p = acceptChance(game, offer);
  const made = n.lastOfferMonth === monthIndex(game.date);
  const set = (o: Partial<Offer>) => setOffer({ ...offer, ...o });
  return (
    <div className="panel bargaining">
      <div className="row spread">
        <h2>Bargaining table: {n.title}</h2>
        <span className={n.status === "action" ? "unsaved" : "muted small"}>
          {n.status === "action" ? `Industrial action, month ${n.actionMonths}` : `Deadline ${formatDate(n.deadline)}`}
        </span>
      </div>
      <p>
        <strong>{game.union.name}</strong> <span className="muted">({game.union.trait}, mood {Math.round(game.union.mood)})</span> is asking for{" "}
        <strong>{n.claim.wage}%</strong> a year{n.claim.fatigueLimits ? ", hard limits on hours" : ""}, no new rostering flexibility, over {n.claim.years} years.
        Treasury's wages policy is {WAGES_POLICY}%.
      </p>
      <div className="offer-grid">
        <label className="dial">
          <div className="dial-head"><span className="dial-label">Pay rise</span><span className="dial-value">{offer.wage.toFixed(2)}% a year</span></div>
          <input type="range" min={OFFER_LIMITS.wage.min} max={OFFER_LIMITS.wage.max} step={OFFER_LIMITS.wage.step} value={offer.wage}
            aria-label="Pay rise" onChange={(e) => set({ wage: Number(e.target.value) })} />
        </label>
        <label className="dial">
          <div className="dial-head"><span className="dial-label">Rostering flexibility</span><span className="dial-value">{["None", "Some", "Full"][offer.flexibility]}</span></div>
          <input type="range" min={0} max={2} step={1} value={offer.flexibility} aria-label="Rostering flexibility" onChange={(e) => set({ flexibility: Number(e.target.value) })} />
          <span className="muted small">Each step puts about 3% more crews on the roster. The union hates giving it up.</span>
        </label>
        <label className="dial">
          <div className="dial-head"><span className="dial-label">Length of deal</span><span className="dial-value">{offer.years} years</span></div>
          <input type="range" min={2} max={4} step={1} value={offer.years} aria-label="Length of deal" onChange={(e) => set({ years: Number(e.target.value) })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={offer.fatigueLimits} onChange={(e) => set({ fatigueLimits: e.target.checked })} />
          Fatigue limits (overtime capped at 10 hours a week for the life of the deal)
        </label>
      </div>
      <div className="accept">
        <span>Chance they accept</span>
        <div className="meter"><div className={`fill ${p >= 0.6 ? "good" : p >= 0.35 ? "mid" : "bad"}`} style={{ width: `${p * 100}%` }} /></div>
        <strong>{Math.round(p * 100)}%</strong>
      </div>
      <p className="muted small">
        Cost against wages policy: {offerCost(offer) >= 0 ? `+$${offerCost(offer)}M` : `-$${Math.abs(offerCost(offer))}M`} a month.
        {offer.wage > WAGES_POLICY ? " The Minister will notice anything above policy." : ""}{" "}
        {irAdvice(game, offer) ?? "With no IR Director, you're reading the room yourself."}
      </p>
      {message && <p className="callout calm">{message}</p>}
      <button className="primary" disabled={made} onClick={() => onOffer(offer)}>
        {made ? "Offer made this month" : "Put this offer to the union"}
      </button>
    </div>
  );
}

// ---------- Finances ----------

export function BudgetDials({ game, onPlan }: { game: GameState; onPlan: (p: Partial<OpsPlan>) => void }) {
  return (
    <PlanEditor game={game} keys={BUDGET_DIALS} onPlan={onPlan} rows={["net", "targets"]}
      title="Programmes and fares"
      intro="Spending that doesn't fix a single thing you can point to, but changes how the railway feels to ride and to work for." />
  );
}

// ---------- Delegation ----------

export function DelegationPanel({ game, onDelegate }: { game: GameState; onDelegate: (r: Remit, d: Partial<Delegation>) => void }) {
  return (
    <div className="panel">
      <h2>Delegation and standing orders</h2>
      <p className="muted small">
        Routine matters go to the executive responsible, who decides under your standing orders and reports in your inbox.
        How well it goes depends on their ability. Serious incidents, history and the consequences of your own decisions always come to you.
      </p>
      <table className="table delegation">
        <thead><tr><th>Area</th><th>Handled by</th><th>Standing orders</th><th>You</th></tr></thead>
        <tbody>
          {REMITS.map((r) => {
            const info = REMIT_INFO[r];
            const st = game.staff[info.role];
            const d = game.delegation[r];
            return (
              <tr key={r}>
                <td>{info.label}<div className="muted small">{info.covers}</div></td>
                <td>
                  {d.personal ? <span className="muted">You</span> : st ? <>{st.name}<div className="stars small">{stars(rating(st))}</div></> :
                    <span className="vacant-tag" title="Nobody to delegate to: these come to you">No {ROLE_INFO[info.role].short}</span>}
                </td>
                <td>
                  <select value={d.stance} disabled={d.personal} aria-label={`Standing orders for ${info.label}`}
                    onChange={(e) => onDelegate(r, { stance: e.target.value as Stance })}>
                    {(Object.keys(STANCES) as Stance[]).map((k) => <option key={k} value={k}>{STANCES[k].label}</option>)}
                  </select>
                  <div className="muted small">{STANCES[d.stance].blurb}</div>
                </td>
                <td>
                  <label className="check">
                    <input type="checkbox" checked={d.personal} onChange={(e) => onDelegate(r, { personal: e.target.checked })} />
                    Handle personally
                  </label>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
