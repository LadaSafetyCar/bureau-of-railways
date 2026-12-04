import { formatDate } from "../engine/dates";
import { costMultiplier } from "../engine/effects";
import { choiceAvailable } from "../engine/game";
import { budget, eventById, fleetAverageAge, fleetFamilies, otp } from "../engine/sim";
import { score } from "../engine/score";
import { metricValue } from "../engine/board";
import { advise, CATEGORY_ROLE, contractLine, rating, ROLE_INFO, senderFor, stars } from "../engine/staff";
import { useState } from "react";
import { TONES } from "../engine/people";
import { PARTY_PROFILES } from "../content/history";
import type { GameState, Interrupt, PressQuestion, PressTone, Role } from "../engine/types";
import { AttributeList } from "./StaffView";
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

export function InterruptView({ game, interrupt, onChoose, onAcknowledge, onNewGame, onContract, onPress }: {
  game: GameState; interrupt: Interrupt; onChoose: (i: number) => void; onAcknowledge: () => void; onNewGame: () => void;
  onContract: (renew: boolean) => void; onPress: (tones: PressTone[]) => void;
}) {
  if (interrupt.kind === "press") return <PressConference game={game} questions={interrupt.questions} reason={interrupt.reason} onSubmit={onPress} />;
  if (interrupt.kind === "event") {
    const ev = eventById(interrupt.eventId);
    const body = typeof ev.body === "function" ? ev.body(game) : ev.body;
    const role = CATEGORY_ROLE[ev.category] ?? "coo";
    const advice = advise(game, ev, ev.choices.map((c) => choiceAvailable(game, c)));
    return (
      <article className={`card event cat-${ev.category}`}>
        <div className="mail-head">
          <span className="from">From: {senderFor(game, role)}</span>
          <span className="kicker">{formatDate(game.date, true)} · {CATEGORY_LABEL[ev.category]}</span>
        </div>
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
        {advice ? (
          <div className="advice">
            <span className="advice-from">{advice.from}</span>
            <span>
              {advice.confidence === "certain" ? "I'd strongly recommend" : advice.confidence === "fairly sure" ? "On balance I'd go with" : "It's close, but I lean towards"}{" "}
              <strong>"{ev.choices[advice.choiceIndex].label}"</strong>.
            </span>
          </div>
        ) : (
          <div className="advice vacant">Nobody is in post as {ROLE_INFO[role].title}, so there is no advice on this one.</div>
        )}
        <div className="choices">
          {ev.choices.map((c, i) => {
            const ok = choiceAvailable(game, c);
            return (
              <button key={i} className={`choice ${advice?.choiceIndex === i ? "advised" : ""}`} disabled={!ok} onClick={() => onChoose(i)}>
                <span className="choice-label">{c.label}{advice?.choiceIndex === i && <span className="tag">Advised</span>}</span>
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

  if (interrupt.kind === "board") {
    const conf = game.board.confidence;
    return (
      <article className="card board">
        <div className="mail-head"><span className="from">From: Chair of the RailCorp Board</span><span className="kicker">January {interrupt.year} · Annual review</span></div>
        <h2>The Board's verdict on {interrupt.year - 1}</h2>
        <ul className="objectives">
          {game.board.lastReview.map((o) => (
            <li key={o.id} className={o.result}>
              <span className="obj-mark">{o.result === "met" ? "✔" : "✘"}</span> {o.text}
              <span className="muted"> (finished at {Math.round(metricValue(game, o.metric))}{o.metric === "otp" ? "%" : o.metric === "cash" ? "M" : ""})</span>
            </li>
          ))}
        </ul>
        <div className="confidence">
          <span>Board confidence</span>
          <div className="meter big"><div className={conf < 25 ? "bad" : conf < 50 ? "mid" : "good"} style={{ width: `${conf}%` }} /></div>
          <strong>{Math.round(conf)}</strong>
        </div>
        <p>{conf >= 70 ? "The Board is delighted with your leadership." : conf >= 45 ? "The Board is broadly satisfied." : conf >= 25 ? "The Board is uneasy. Another poor year would be dangerous." : "The Board is close to losing patience with you."}</p>
        <h3>Objectives for {interrupt.year}</h3>
        <ul className="objectives">{game.board.objectives.map((o) => <li key={o.id}>• {o.text}</li>)}</ul>
        <button className="primary" onClick={onAcknowledge}>Understood</button>
      </article>
    );
  }

  if (interrupt.kind === "contract") {
    const role = (Object.keys(game.staff) as Role[]).find((r) => game.staff[r]?.id === interrupt.staffId);
    const st = role ? game.staff[role] : null;
    if (!st || !role) return <article className="card"><button onClick={() => onContract(false)}>Continue</button></article>;
    return (
      <article className="card contract">
        <div className="mail-head"><span className="from">From: {st.name}</span><span className="kicker">Contract expiring</span></div>
        <h2>{st.name}'s contract is up</h2>
        <p>{st.name} ({ROLE_INFO[role].title}, {stars(rating(st))}) is out of contract this month and wants a three-year renewal with a 10% rise.</p>
        <AttributeList staff={st} />
        <p className="muted">{contractLine(st)}</p>
        <div className="row">
          <button className="primary" onClick={() => onContract(true)}>Renew for three years (${Math.round(st.salary * 1.1)}k a year)</button>
          <button onClick={() => onContract(false)}>Let them go (the post becomes vacant)</button>
        </div>
      </article>
    );
  }

  if (interrupt.kind === "sacked") {
    const sc = score(game);
    return (
      <article className="card ending sacked">
        <div className="kicker">{formatDate(game.date, true)} · Relieved of duties</div>
        <h2>You have been sacked</h2>
        <p>{game.sackedReason}</p>
        <p>Final score <strong>{sc.total}</strong>: {sc.tier.name}.</p>
        <div className="row">
          {!game.over && <button className="primary" onClick={onAcknowledge}>Clear your desk</button>}
          <button onClick={onNewGame}>New game</button>
        </div>
      </article>
    );
  }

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
        {interrupt.share !== undefined && interrupt.parts && (
          <>
            <p>The sitting government's share of the two-party vote: <strong>{interrupt.share}%</strong>.</p>
            <table className="table">
              <tbody>
                {interrupt.parts.map((p) => (
                  <tr key={p.label}><td>{p.label}</td><td className={p.value > 0 ? "good" : p.value < 0 ? "bad" : ""}>{p.value > 0 ? "+" : ""}{p.value.toFixed(1)}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {interrupt.changed && (
          <>
            <h3>The new government's approach</h3>
            <ul>{PARTY_PROFILES[interrupt.winner].platform.map((x) => <li key={x}>{x}</li>)}</ul>
          </>
        )}
        <p className="muted">A great railway helps, but it can't save a tired government.</p>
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

function PressConference({ game, questions, reason, onSubmit }: {
  game: GameState; questions: PressQuestion[]; reason: string; onSubmit: (tones: PressTone[]) => void;
}) {
  const [tones, setTones] = useState<(PressTone | undefined)[]>(questions.map(() => undefined));
  const ready = tones.every(Boolean);
  return (
    <article className="card press">
      <div className="mail-head">
        <span className="from">From: {senderFor(game, "comms")}</span>
        <span className="kicker">{formatDate(game.date, true)} · Press conference</span>
      </div>
      <h2>{reason === "incident" ? "Emergency press conference" : "The press pack is waiting"}</h2>
      <p className="muted">Choose a tone for each answer. Confidence pays off only if the numbers back you up.</p>
      {questions.map((q, i) => (
        <div key={q.id} className="press-q">
          <p className="question">“{q.text}”</p>
          <div className="tones">
            {(Object.keys(TONES) as PressTone[]).map((t) => (
              <button key={t} className={`tone ${tones[i] === t ? "picked" : ""}`} title={TONES[t].blurb}
                onClick={() => setTones(tones.map((x, k) => (k === i ? t : x)))}>
                {TONES[t].label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button className="primary" disabled={!ready} onClick={() => onSubmit(tones as PressTone[])}>Face the cameras</button>
    </article>
  );
}
