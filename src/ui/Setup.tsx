import { useState } from "react";
import { BACKGROUNDS, CHARACTERS } from "../content/traits";
import type { NewGameConfig } from "../engine/game";
import type { Effects, Mode, Trait } from "../engine/types";

const STAT_LABELS: Record<string, string> = {
  safety: "Safety", trust: "Trust", morale: "Morale", govt: "Govt",
  cash: "Cash $M", crew: "Crews", culture: "Safety culture", signalling: "Signalling", track: "Track", fleet: "Fleet",
};

function startSummary(e: Effects): string {
  return Object.entries(e)
    .filter(([, v]) => typeof v === "number" && v !== 0)
    .map(([k, v]) => `${STAT_LABELS[k] ?? k} ${(v as number) > 0 ? "+" : ""}${v}`)
    .join(", ");
}

function TraitPicker({ title, traits, value, onChange }: {
  title: string; traits: Trait[]; value: string; onChange: (id: string) => void;
}) {
  return (
    <fieldset className="trait-picker">
      <legend>{title}</legend>
      {traits.map((t) => (
        <label key={t.id} className={`trait ${value === t.id ? "selected" : ""}`}>
          <input type="radio" name={title} checked={value === t.id} onChange={() => onChange(t.id)} />
          <span className="trait-name">{t.name}</span>
          <span className="trait-blurb">{t.blurb}</span>
          {startSummary(t.start) && <span className="trait-start">{startSummary(t.start)}</span>}
        </label>
      ))}
    </fieldset>
  );
}

export function Setup({ onStart, onBack }: { onStart: (c: NewGameConfig) => void; onBack: () => void }) {
  const [name, setName] = useState("");
  const [background, setBackground] = useState(BACKGROUNDS[0].id);
  const [character, setCharacter] = useState(CHARACTERS[0].id);
  const [mode, setMode] = useState<Mode>("realist");
  const [seed, setSeed] = useState("");

  return (
    <div className="setup">
      <header className="setup-head">
        <button className="link" onClick={onBack}>&larr; Back</button>
        <h1>Appointment of the Chief Executive</h1>
        <p>Who takes the job the morning after Waterfall?</p>
      </header>
      <label className="field">
        <span>Your name</span>
        <input value={name} maxLength={40} placeholder="e.g. Alex Morgan" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="setup-grid">
        <TraitPicker title="Background" traits={BACKGROUNDS} value={background} onChange={setBackground} />
        <TraitPicker title="Character" traits={CHARACTERS} value={character} onChange={setCharacter} />
      </div>
      <fieldset className="mode-picker">
        <legend>Mode</legend>
        <label className={`trait ${mode === "realist" ? "selected" : ""}`}>
          <input type="radio" checked={mode === "realist"} onChange={() => setMode("realist")} />
          <span className="trait-name">Realist</span>
          <span className="trait-blurb">Real Sydney history, real budgets, state elections change the government. Try to steer toward a better railway.</span>
        </label>
        <label className="trait disabled">
          <input type="radio" disabled />
          <span className="trait-name">Tycoon (coming later)</span>
          <span className="trait-blurb">Build whatever you can afford: naming rights, air-rights towers, your own metro.</span>
        </label>
      </fieldset>
      <div className="setup-foot">
        <label className="field small">
          <span>Seed (optional)</span>
          <input value={seed} placeholder="random" onChange={(e) => setSeed(e.target.value)} />
        </label>
        <button
          className="primary big"
          onClick={() => onStart({ ceoName: name.trim() || "The CEO", background, character, mode, seed: seed.trim() || undefined })}
        >
          Take the job
        </button>
      </div>
      <p className="fineprint">This version plays from February 2003 to the March 2007 state election, then gives you an interim review.</p>
    </div>
  );
}
