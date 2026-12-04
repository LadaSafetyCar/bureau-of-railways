import { useEffect, useRef, useState } from "react";
import { acknowledge, advance, choose, newGame, renameFleetClass, setPolicies, type NewGameConfig } from "../engine/game";
import type { AppliedDeltas } from "../engine/effects";
import { eventById } from "../engine/sim";
import type { GameState, Policies } from "../engine/types";
import { Desk } from "./Desk";
import { Setup } from "./Setup";
import { autosave, clearAutosave, importSave, loadAutosave } from "./storage";

export interface LastResult {
  title: string;
  label: string;
  applied: AppliedDeltas;
  outcome?: string;
}

type Screen = "title" | "setup" | "game";

export function App() {
  const [screen, setScreen] = useState<Screen>("title");
  const [game, setGame] = useState<GameState | null>(null);
  const [result, setResult] = useState<LastResult | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [saved] = useState(() => loadAutosave());
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (game) autosave(game);
  }, [game]);

  const start = (cfg: NewGameConfig) => {
    setGame(newGame(cfg));
    setResult(null);
    setScreen("game");
  };

  const load = (s: GameState) => {
    setGame(s);
    setResult(null);
    setScreen("game");
  };

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      load(await importSave(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file");
    }
  };

  if (screen !== "game" || !game) {
    const resumable = game ?? saved;
    if (screen === "setup") return <Setup onStart={start} onBack={() => setScreen("title")} />;
    return (
      <div className="title-screen">
        <div className="title-card">
          <div className="logo-mark">C</div>
          <h1>CityRail</h1>
          <p className="subtitle">On the Right Track</p>
          <p className="premise">
            1 February 2003. Seven people died at Waterfall yesterday. The CEO has resigned. The job is yours until
            New Year's Eve 2026.
          </p>
          <div className="title-actions">
            <button className="primary" onClick={() => setScreen("setup")}>New game</button>
            {resumable && !resumable.over && (
              <button onClick={() => load(resumable)}>
                Continue {resumable.ceo.name}'s game
              </button>
            )}
            <button onClick={() => fileRef.current?.click()}>Import save file</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden
              onChange={(e) => onImport(e.target.files?.[0])} />
          </div>
          {error && <p className="error">{error}</p>}
          <p className="fineprint">
            Alt-history. Real events set the scene; your decisions decide what happens next. Runs entirely in your
            browser; no AI, no server.
          </p>
        </div>
      </div>
    );
  }

  const onContinue = () => {
    const before = game.history.length;
    const next = advance(game);
    setSkipped(next.history.length - before);
    setResult(null);
    setGame(next);
  };

  const onChoose = (i: number) => {
    const top = game.queue[0];
    if (top?.kind !== "event") return;
    const r = choose(game, i);
    const ev = eventById(top.eventId);
    setResult({ title: ev.title, label: ev.choices[i].label, applied: r.applied, outcome: r.outcome });
    setGame(r.state);
  };

  return (
    <Desk
      game={game}
      result={result}
      skipped={skipped}
      onContinue={onContinue}
      onChoose={onChoose}
      onAcknowledge={() => { setResult(null); setGame(acknowledge(game)); }}
      onDismissResult={() => setResult(null)}
      onPolicies={(p: Partial<Policies>) => setGame(setPolicies(game, p))}
      onQuit={() => { setScreen("title"); }}
      onNewGame={() => { clearAutosave(); setGame(null); setScreen("setup"); }}
      onLoad={load}
      onRename={(id, name) => setGame(renameFleetClass(game, id, name))}
    />
  );
}
