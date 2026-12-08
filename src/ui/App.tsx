import { useEffect, useRef, useState } from "react";
import {
  acknowledge, advance, answerPressConference, beginResearch, buildFacility, choose, deleteDesign, orderFleet, saveDesign, peopleAction, startLineWork, decideContract, findCandidates, hireCandidate, markRead, newGame, renameFleetClass,
  sackStaff, setDelegation, setPlan, submitOffer, type NewGameConfig,
} from "../engine/game";
import type { AppliedDeltas } from "../engine/effects";
import { eventById } from "../engine/sim";
import type { GameState, Role } from "../engine/types";
import { Shell, type ScreenId } from "./Shell";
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
  const [view, setView] = useState<ScreenId>("inbox");
  const [peopleMessage, setPeopleMessage] = useState("");
  const [offerMessage, setOfferMessage] = useState("");
  const [saved] = useState(() => loadAutosave());
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (game) autosave(game);
  }, [game]);

  const start = (cfg: NewGameConfig) => {
    setGame(newGame(cfg));
    setView("inbox");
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
    if (next.queue.length) setView("inbox");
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
    <Shell
      game={game}
      screen={view}
      setScreen={setView}
      result={result}
      skipped={skipped}
      onContinue={onContinue}
      onChoose={onChoose}
      onAcknowledge={() => { setResult(null); setGame(acknowledge(game)); }}
      onContract={(renew) => setGame(decideContract(game, renew))}
      onDismissResult={() => setResult(null)}
      onPlan={(p) => setGame(setPlan(game, p))}
      onDelegate={(r, d) => setGame(setDelegation(game, r, d))}
      onOffer={(o) => {
        try { const r = submitOffer(game, o); setOfferMessage(r.message); setGame(r.state); }
        catch (e) { setOfferMessage(e instanceof Error ? e.message : String(e)); }
      }}
      offerMessage={offerMessage}
      onRename={(id, name) => setGame(renameFleetClass(game, id, name))}
      onSearch={(r: Role) => setGame(findCandidates(game, r))}
      onHire={(r: Role, id: string) => setGame(hireCandidate(game, r, id))}
      onSack={(r: Role) => setGame(sackStaff(game, r))}
      onRead={(id?: number) => setGame(markRead(game, id))}
      onQuit={() => { setScreen("title"); }}
      onNewGame={() => { clearAutosave(); setGame(null); setScreen("setup"); }}
      onLoad={load}
      onLineWork={(line, w) => setGame(startLineWork(game, line, w))}
      onBuild={(id) => setGame(buildFacility(game, id))}
      onResearch={(id) => setGame(beginResearch(game, id))}
      onPeople={(a) => { const r = peopleAction(game, a); setPeopleMessage(r.message); setGame(r.state); }}
      peopleMessage={peopleMessage}
      onSaveDesign={(d) => setGame(saveDesign(game, d))}
      onDeleteDesign={(id) => setGame(deleteDesign(game, id))}
      onOrderFleet={(id, cars, replace) => setGame(orderFleet(game, id, cars, replace))}
      onPress={(tones) => {
        const r = answerPressConference(game, tones);
        setResult({ title: "Press conference", label: r.trust >= 0 ? "A good day in front of the cameras" : "A rough day in front of the cameras", applied: { trust: r.trust }, outcome: r.lines.join(" ") });
        setGame(r.state);
      }}
    />
  );
}
