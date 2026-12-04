// Train designer, in the spirit of Motorsport Manager's car design screen:
// pick a part for each slot, watch the ratings move, save the design and order a fleet of it.
import { useMemo, useState } from "react";
import { RESEARCH } from "../content/hq";
import { PARTS, SLOTS, type PartDef, type PartSlot } from "../content/trains";
import { costMultiplier } from "../engine/effects";
import { designFrozen, designProblems, newDesign, orderBlocked, partLocked, rateDesign, suggestDesign } from "../engine/trains";
import type { GameState, TrainDesign } from "../engine/types";
import { ORDER_SIZES } from "../content/trains";
import { Bar } from "./Charts";

export const LIVERIES: { id: string; name: string; body: string; stripe: string }[] = [
  { id: "cityrail", name: "CityRail blue and yellow", body: "#d9dde2", stripe: "#1f4fa3" },
  { id: "stainless", name: "Bare stainless", body: "#c7ccd1", stripe: "#7d858c" },
  { id: "harbour", name: "Harbour teal", body: "#dfe6e6", stripe: "#0f8a8a" },
  { id: "sunset", name: "Sunset orange", body: "#e7e2dc", stripe: "#e0701b" },
  { id: "heritage", name: "Heritage red", body: "#d8d2c8", stripe: "#9b2226" },
];

const tone = (v: number) => (v < 40 ? "bad" : v < 55 ? "mid" : "good");
const researchName = (id?: string) => RESEARCH.find((r) => r.id === id)?.name ?? id;

/** A 2D side view of two cars, drawn from the chosen parts. */
export function TrainPreview({ d }: { d: TrainDesign }) {
  const deck = PARTS.body.find((p) => p.id === d.parts.body)?.deck ?? "double";
  const livery = LIVERIES.find((l) => l.id === d.parts.livery) ?? LIVERIES[0];
  const doorsPerSide = deck === "single" ? 3 : 2;
  const carH = deck === "double" ? 74 : 52;
  const top = 112 - carH;
  const cars = [0, 1];
  const carW = 270, gap = 8, x0 = 20;
  const bogie = d.parts.bogies;
  const hybrid = d.parts.traction === "hybrid";
  const camera = d.parts.doors === "camera";
  return (
    <svg className="train-preview" viewBox="0 0 600 150" role="img" aria-label={`Side view of ${d.name}`}>
      <line x1="0" y1="136" x2="600" y2="136" className="rail" />
      {cars.map((c) => {
        const x = x0 + c * (carW + gap);
        const cab = c === 0;
        const windowsY = deck === "double" ? [top + 12, top + 44] : [top + 14];
        const doorW = d.parts.doors === "plug" ? 20 : 26;
        const doors: [number, number][] = Array.from({ length: doorsPerSide }, (_, i) => {
          const dx = deck === "single" ? x + 45 + i * 85 : x + (i === 0 ? 14 : carW - 14 - doorW);
          return [dx, dx + doorW];
        });
        return (
          <g key={c}>
            {/* body */}
            <path d={cab
              ? `M${x + 18} ${top} H${x + carW} V${top + carH} H${x} V${top + 22} Q${x} ${top} ${x + 18} ${top} Z`
              : `M${x} ${top} H${x + carW - 18} Q${x + carW} ${top} ${x + carW} ${top + 22} V${top + carH} H${x} Z`}
              fill={livery.body} className="car-body" />
            <rect x={x} y={top + carH - 14} width={carW} height={6} fill={livery.stripe} />
            {/* windows, skipping the door openings */}
            {windowsY.map((wy) => Array.from({ length: 8 }, (_, i) => {
              const wx = x + 26 + i * 30;
              if (doors.some(([a, b]) => wx + 22 > a - 3 && wx < b + 3)) return null;
              return <rect key={`${wy}-${i}`} x={wx} y={wy} width={22} height={deck === "double" ? 16 : 18} rx={2} className="car-window" />;
            }))}
            {/* doors */}
            {doors.map(([a, b], i) => (
              <rect key={i} x={a} y={top + (deck === "double" ? 30 : 8)} width={b - a} height={40} className="car-door" fill={livery.stripe} />
            ))}
            {camera && <circle cx={x + carW / 2} cy={top + 6} r={3} className="car-camera" />}
            {/* pantograph */}
            {c === 1 && (
              <path d={`M${x + 120} ${top} L${x + 135} ${top - 14} L${x + 150} ${top} M${x + 125} ${top - 14} H${x + 145}`} className="pantograph" />
            )}
            {cab && <rect x={x + 4} y={top + 18} width={12} height={14} rx={2} className="car-window" />}
            {/* underframe */}
            {hybrid && <rect x={x + 100} y={top + carH} width={70} height={9} className="battery" />}
            {[x + 40, x + carW - 40].map((bx) => (
              <g key={bx} className={`bogie ${bogie}`}>
                <rect x={bx - 22} y={top + carH} width={44} height={6} rx={bogie === "air" ? 3 : 0} />
                <circle cx={bx - 12} cy={130} r={6} />
                <circle cx={bx + 12} cy={130} r={6} />
                {bogie === "steerable" && <path d={`M${bx - 12} 130 L${bx + 12} 130`} className="steer" />}
                {bogie === "monitored" && <circle cx={bx} cy={top + carH + 3} r={2.2} className="sensor" />}
              </g>
            ))}
          </g>
        );
      })}
      {d.parts.safety === "etcs" && <rect x={x0 + 50} y={138} width={18} height={4} className="balise" />}
    </svg>
  );
}

function Rating({ label, value }: { label: string; value: number }) {
  return (
    <>
      <span>{label}</span>
      <Bar value={value} tone={tone(value)} />
      <strong>{Math.round(value)}</strong>
    </>
  );
}

function delta(p: PartDef) {
  const bits: string[] = [];
  const add = (n: number | undefined, label: string) => { if (n) bits.push(`${n > 0 ? "+" : ""}${n} ${label}`); };
  add(p.capacity, "capacity"); add(p.reliability, "reliability"); add(p.comfort, "comfort"); add(p.dwell, "boarding"); add(p.safety, "safety");
  if (p.govt) bits.push(`${p.govt > 0 ? "+" : ""}${p.govt} Govt Confidence`);
  if (p.energySaving) bits.push(`saves $${p.energySaving}M a month per 100 cars`);
  bits.push(p.cost === 0 ? "no extra cost" : `${p.cost > 0 ? "+" : "-"}$${Math.abs(p.cost)}M a car`);
  return bits.join(", ");
}

export function DesignerScreen({ game: s, onSave, onDelete, onOrder }: {
  game: GameState;
  onSave: (d: TrainDesign) => void;
  onDelete: (id: string) => void;
  onOrder: (id: string, cars: number, replace?: string) => void;
}) {
  const [draft, setDraft] = useState<TrainDesign>(() => s.designs[0] ? structuredClone(s.designs[0]) : { ...newDesign(s), parts: { ...newDesign(s).parts, livery: "cityrail" } });
  const [slot, setSlot] = useState<PartSlot>("body");
  const [cars, setCars] = useState(160);
  const [replace, setReplace] = useState<string>("");
  const r = useMemo(() => rateDesign(draft), [draft]);
  const frozen = designFrozen(s, draft.id);
  const saved = s.designs.find((x) => x.id === draft.id);
  const dirty = !saved || JSON.stringify(saved) !== JSON.stringify({ ...draft, name: draft.name.trim() || draft.id });
  const problems = designProblems(s, draft);
  const price = r.costPerCar * costMultiplier(s, ["fleet", "project"]);
  const orderMsg = saved && !dirty ? orderBlocked(s, saved, cars) : "Save the design first.";
  const set = (k: string, v: string) => setDraft({ ...draft, parts: { ...draft.parts, [k]: v } });

  const startNew = (base?: TrainDesign) => {
    const fresh = newDesign(s);
    setDraft(base ? { id: fresh.id, name: `${base.name} II`, parts: { ...base.parts } } : { ...fresh, parts: { ...fresh.parts, livery: "cityrail" } });
  };

  return (
    <div className="screen designer">
      <div className="panel span-all designer-top">
        <div className="row spread">
          <input className="design-name" value={draft.name} disabled={frozen} maxLength={40}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Design name" />
          <div className="row">
            <button onClick={() => startNew()}>New design</button>
            <button onClick={() => {
              const parts = { ...suggestDesign(s).parts, livery: draft.parts.livery ?? "cityrail" };
              if (frozen) { const f = newDesign(s); setDraft({ id: f.id, name: f.name, parts }); } else setDraft({ ...draft, parts });
            }}>Suggest the best parts</button>
            {frozen
              ? <button onClick={() => startNew(draft)}>Copy as a new design</button>
              : <button className="primary" disabled={problems.length > 0 || !dirty} onClick={() => onSave(draft)}>{saved ? "Save changes" : "Save design"}</button>}
          </div>
        </div>
        <TrainPreview d={draft} />
        {frozen && <p className="muted small">This design has been ordered, so it's locked. Copy it to make a new version.</p>}
        {problems.length > 0 && <p className="down small">{problems[0]}</p>}
      </div>

      <div className="panel">
        <div className="slot-tabs" role="tablist">
          {SLOTS.map((x) => (
            <button key={x.id} role="tab" aria-selected={slot === x.id} className={slot === x.id ? "picked" : ""} onClick={() => setSlot(x.id)}>{x.label}</button>
          ))}
        </div>
        <div className="works">
          {PARTS[slot].map((p) => {
            const locked = partLocked(s, p);
            return (
              <button key={p.id} className={`choice ${draft.parts[slot] === p.id ? "advised" : ""}`} disabled={frozen || !!locked}
                onClick={() => set(slot, p.id)}>
                <span className="choice-label">{draft.parts[slot] === p.id ? "✔ " : ""}{p.name}</span>
                <span className="choice-detail">{p.blurb}</span>
                <span className="choice-detail">{delta(p)}</span>
                {locked && <span className="choice-locked">Research {researchName(p.requires)} in the HQ to unlock</span>}
              </button>
            );
          })}
        </div>
        <h3>Livery</h3>
        <div className="row">
          {LIVERIES.map((l) => (
            <button key={l.id} className={`swatch-btn ${(draft.parts.livery ?? "cityrail") === l.id ? "picked" : ""}`} disabled={frozen}
              title={l.name} aria-label={l.name} onClick={() => set("livery", l.id)}>
              <i style={{ background: l.body }} /><i style={{ background: l.stripe }} />
            </button>
          ))}
        </div>
      </div>

      <div className="col">
        <div className="panel">
          <h2>Ratings</h2>
          <div className="mini-bars ratings">
            <Rating label="Capacity" value={r.capacity} />
            <Rating label="Reliability" value={r.reliability} />
            <Rating label="Comfort" value={r.comfort} />
            <Rating label="Boarding speed" value={r.dwell} />
          </div>
          <div className="line-figs">
            <div><span className="muted small">Price a car</span><strong>${price.toFixed(1)}M</strong></div>
            <div><span className="muted small">Delivery</span><strong>{r.lead} months</strong></div>
            <div><span className="muted small">Safety on entry</span><strong>+{r.safety}</strong></div>
          </div>
          <p className="muted small">
            50 is a Tangara. Capacity eases crowding, reliability lifts fleet condition, comfort lifts Public Trust and boarding speed lifts on-time running,
            each in proportion to how much of the fleet is this design. {r.newParts > 0 && `${r.newParts} part${r.newParts === 1 ? "" : "s"} from your own lab add delivery risk.`}
          </p>
        </div>

        <div className="panel">
          <h2>Order a fleet</h2>
          <div className="row">
            <label>Cars{" "}
              <select value={cars} onChange={(e) => setCars(Number(e.target.value))}>
                {ORDER_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>Replace{" "}
              <select value={replace} onChange={(e) => setReplace(e.target.value)}>
                <option value="">Nothing (add to the fleet)</option>
                {s.fleet.filter((f) => f.id !== draft.id).map((f) => <option key={f.id} value={f.id}>{f.name} ({f.cars} cars, built {f.builtYear})</option>)}
              </select>
            </label>
          </div>
          <p className="small">Total about <strong>${Math.round(price * cars)}M</strong>, paid monthly over {r.lead} months. You have ${Math.round(s.cash)}M.</p>
          <button className="primary" disabled={!!orderMsg} onClick={() => onOrder(draft.id, cars, replace || undefined)}>Place the order</button>
          {orderMsg && <p className="muted small">{orderMsg}</p>}
        </div>
      </div>

      <div className="panel span-all">
        <h2>Design office</h2>
        {s.designs.length === 0 ? <p className="muted">No saved designs yet.</p> : (
          <table className="table clickable">
            <thead><tr><th>Design</th><th>Capacity</th><th>Reliability</th><th>Comfort</th><th>Boarding</th><th>$M a car</th><th>In service</th><th /></tr></thead>
            <tbody>
              {s.designs.map((d) => {
                const dr = rateDesign(d);
                const inService = s.fleet.find((f) => f.id === d.id)?.cars ?? 0;
                const building = s.projects.find((p) => p.id === `order-${d.id}`);
                return (
                  <tr key={d.id} className={draft.id === d.id ? "selected" : ""} onClick={() => setDraft(structuredClone(d))}>
                    <td>{d.name}</td><td>{dr.capacity}</td><td>{dr.reliability}</td><td>{dr.comfort}</td><td>{dr.dwell}</td><td>{dr.costPerCar}</td>
                    <td>{building ? `Building, ${building.monthsLeft} months left` : inService ? `${inService} cars` : "Not ordered"}</td>
                    <td>{!designFrozen(s, d.id) && <button className="link" onClick={(e) => { e.stopPropagation(); onDelete(d.id); }}>Delete</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
