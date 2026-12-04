import { formatDate } from "../engine/dates";
import { costMultiplier } from "../engine/effects";
import { choiceAvailable } from "../engine/game";
import { budget, eventById, fleetAverageAge, fleetFamilies, otp } from "../engine/sim";
import { score } from "../engine/score";
import type { GameState, Interrupt } from "../engine/types";
import type { LastResult } from "./App";

const LABELS: Record<string, string> = {
  safety: "Safety", trust: "Public Trust", morale: "Morale", govt: "Govt Confidence",
  signalling: "Signalling", track: "Track", fleet: "Fleet", crew: "Crews", culture: "Safety culture", cash: "Cash",
};
const HIDDEN = new Set(["signalling", "track", "fleet", "crew", "culture"]);

const CATEGORY_LABEL: Record<string, string> = {
  crisis: "Crisis", politics: "Politics", industrial: "Industrial", operations: "Operations", safety: "Safety",
  tender: "Tender", finance: "Finance", media: "Media", history: "History",
};

function paragraphs(text: string) {
  return text.split("\n\n").map((t, i) => <p key={i}>{t}</p>);
}

export function InterruptView({ game, interrupt, onChoose, onAcknowledge, onNewGame }: {
  game: GameState; interrupt: Interrupt; onChoose: (i: number) => void; onAcknowledge: () => void; onNewGame: () => void;
}) {
  if (interrupt.kind === "event") {
    const ev = eventById(interrupt.eventId);
    const body = typeof ev.body === "function" ? ev.body(game) : ev.body;
    return (
      <article className={`card event cat-${ev.category}`}>
        <div className="kicker">{formatDate(game.date, true)} · {CATEGORY_LABEL[ev.category]}</div>
        <h2>{ev.title}</h2>
        {paragraphs(body)}
        {ev.bids && (
          <table className="table bids">
            <thead><tr><th></th><th>Model</th><th>Maker</th><th>For</th><th>Against</th></tr></thead>
            <tbody>
              {ev.bids.map((b, i) => (
                <tr key={i}>
                  <td className="bid-letter">{String.fromCharCode(65 + i)}</td>
                  <td><strong>{b.model}</strong></td>
                  <td>{b.maker}</td>
                  <td className="pros">{b.pros.join("; ")}</td>
                  <td className="cons">{b.cons.join("; ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {ev.engineeringNote && <p className="eng-note"><strong>Engineering note:</strong> {ev.engineeringNote}</p>}
        <div className="choices">
          {ev.choices.map((c, i) => {
            const ok = choiceAvailable(game, c);
            return (
              <button key={i} className="choice" disabled={!ok} onClick={() => onChoose(i)}>
                <span className="choice-label">{c.label}</span>
                {c.detail && <span className="choice-detail">{c.detail}</span>}
                {c.project && (
                  <span className="choice-detail">
                    Project: ${Math.round(c.project.totalCost * costMultiplier(game, [...(c.project.tags ?? []), ...(c.tags ?? []), ev.category, "project"]))}M over {c.project.months} months
                  </span>
                )}
                {!ok && c.lockedReason && <span className="choice-locked">{c.lockedReason}</span>}
              </button>
            );
          })}
        </div>
      </article>
    );
  }

  if (interrupt.kind === "audit") return <Audit game={game} year={interrupt.year} onOk={onAcknowledge} />;

  if (interrupt.kind === "election") {
    return (
      <article className="card election">
        <div className="kicker">{formatDate(game.date, true)} · State election</div>
        <h2>{interrupt.changed ? `Change of government: ${interrupt.winner} wins` : `${interrupt.winner} returned`}</h2>
        <p>
          {interrupt.changed
            ? "A new Transport Minister arrives with new priorities and no loyalty to you. Government Confidence resets toward neutral; you will have to earn it again."
            : "The government is returned. The Minister stays, and Cabinet's view of CityRail carries over into the new term."}
        </p>
        <p className="muted">Rail was one issue among many. Public Trust in the railway nudged the result.</p>
        <button className="primary" onClick={onAcknowledge}>Continue</button>
      </article>
    );
  }

  const sc = score(game);
  return (
    <article className="card ending">
      <div className="kicker">{formatDate(game.date, true)} · {game.date.year >= 2026 ? "Final review" : "Interim review"}</div>
      <h2>{sc.tier.name}</h2>
      <div className="big-score">{sc.total}<small>/100</small></div>
      <p>{sc.tier.blurb}</p>
      <table className="table">
        <tbody>
          {sc.parts.map((pt) => (
            <tr key={pt.label}><td>{pt.label}</td><td>{pt.value}</td><td className="muted">x{pt.weight}</td></tr>
          ))}
          <tr><td>Legacy projects</td><td>+{sc.legacy}</td><td /></tr>
        </tbody>
      </table>
      <p className="muted">
        This version ends at the March 2007 election. The full campaign to New Year's Eve 2026 is still being built.
      </p>
      <div className="row">
        {!game.over && <button className="primary" onClick={onAcknowledge}>Finish</button>}
        <button onClick={onNewGame}>New game</button>
      </div>
    </article>
  );
}

function Audit({ game, year, onOk }: { game: GameState; year: number; onOk: () => void }) {
  const y = game.yearStart;
  const b = budget(game);
  const rows: [string, number, number][] = [
    ["Safety", y.safety, game.stats.safety],
    ["Public Trust", y.trust, game.stats.trust],
    ["Morale", y.morale, game.stats.morale],
    ["Govt Confidence", y.govt, game.stats.govt],
    ["On-time running %", y.otp, otp(game)],
    ["Cash $M", y.cash, game.cash],
  ];
  return (
    <article className="card audit">
      <div className="kicker">January {year} · Annual fiscal and asset audit</div>
      <h2>The {year - 1} Year in Review</h2>
      <table className="table">
        <thead><tr><th></th><th>Start of year</th><th>Now</th><th>Change</th></tr></thead>
        <tbody>
          {rows.map(([l, a, n]) => (
            <tr key={l}>
              <td>{l}</td><td>{Math.round(a)}</td><td>{Math.round(n)}</td>
              <td className={n - a >= 0 ? "up" : "down"}>{n - a >= 0 ? "+" : ""}{Math.round(n - a)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="audit-notes">
        <li>Treasury capital grant for {year}: <strong>${String(game.flags.lastGrant ?? 0)}M</strong> (bigger when Government Confidence is high).</li>
        <li>Operating position: {b.net >= 0 ? "+" : ""}${b.net}M a month, with ${b.projects}M a month committed to projects.</li>
        <li>Fleet: {game.fleet.reduce((n, f) => n + f.cars, 0)} cars in {game.fleet.length} classes from {fleetFamilies(game).length} manufacturer families, average age {fleetAverageAge(game).toFixed(0)} years.</li>
        <li>Standards: standard gauge (1435 mm), 1500 V DC overhead{game.flags.atp ? `, train protection: ${String(game.flags.atp).toUpperCase()}` : ", no automatic train protection"}.</li>
        <li>Active projects: {game.projects.length ? game.projects.map((p) => p.name).join(", ") : "none"}.</li>
      </ul>
      <button className="primary" onClick={onOk}>Approve the accounts</button>
    </article>
  );
}

export function ResultView({ result, onDone }: { result: LastResult; onDone: () => void }) {
  const entries = Object.entries(result.applied).filter(([, v]) => v);
  return (
    <article className="card result">
      <div className="kicker">{result.title}</div>
      <h2>{result.label}</h2>
      {result.outcome && <p>{result.outcome}</p>}
      {entries.length > 0 && (
        <ul className="deltas">
          {entries.map(([k, v]) => (
            <li key={k} className={(v as number) > 0 ? "up" : "down"}>
              {LABELS[k] ?? k}{" "}
              {HIDDEN.has(k)
                ? (v as number) > 0 ? "improved" : "worsened"
                : `${(v as number) > 0 ? "+" : ""}${k === "cash" ? `$${Math.round(v as number)}M` : Math.round((v as number) * 10) / 10}`}
            </li>
          ))}
        </ul>
      )}
      <button className="primary" onClick={onDone}>Back to the desk</button>
    </article>
  );
}
