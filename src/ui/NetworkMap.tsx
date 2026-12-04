// A schematic 2D map of the CityRail network with trains moving along each line,
// in the spirit of Motorsport Manager's race view. Delayed trains stop and glow red.
// The animation is cosmetic only; it never touches game state.
import { useEffect, useMemo, useState } from "react";
import { LINES, STATIONS } from "../content/lines";
import type { LineMetrics } from "../engine/lines";

type Pt = [number, number];

function offsetPath(points: Pt[], off: number): Pt[] {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [p[0] - (dy / len) * off, p[1] + (dx / len) * off];
  });
}

function pointAt(points: Pt[], u: number): Pt {
  const segs = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const total = segs.reduce((n, x) => n + x, 0);
  let d = u * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i]) {
      const f = segs[i] ? d / segs[i] : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * f, points[i][1] + (points[i + 1][1] - points[i][1]) * f];
    }
    d -= segs[i];
  }
  return points[points.length - 1];
}

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

export function NetworkMap({ metrics, selected, onSelect, services }: {
  metrics: Record<string, LineMetrics>;
  selected?: string;
  onSelect: (id: string) => void;
  services: Record<string, number>;
}) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      setT((now - start) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const paths = useMemo(
    () => Object.fromEntries(LINES.map((l, i) => [l.id, offsetPath(l.stations.map((s) => [STATIONS[s].x, STATIONS[s].y] as Pt), (i - 5.5) * 2.2)])),
    [],
  );

  return (
    <svg className="network-map" viewBox="0 0 920 790" role="img" aria-label="CityRail network map">
      <rect x="0" y="0" width="920" height="790" className="map-bg" />
      <path d="M690 370 Q720 400 760 400 L920 400 L920 0 L700 0 Q720 200 690 370 Z" className="map-water" />
      <text x="820" y="300" className="map-water-label">Tasman Sea</text>
      {LINES.map((l) => {
        const pts = paths[l.id];
        const m = metrics[l.id];
        const bad = m && m.otp < 75;
        return (
          <g key={l.id} className={`map-line ${selected === l.id ? "selected" : ""} ${selected && selected !== l.id ? "dim" : ""}`} onClick={() => onSelect(l.id)}>
            {bad && <polyline points={pts.map((p) => p.join(",")).join(" ")} className="map-trouble" />}
            <polyline points={pts.map((p) => p.join(",")).join(" ")} stroke={l.color} className="map-track" />
            <polyline points={pts.map((p) => p.join(",")).join(" ")} className="map-hit" />
          </g>
        );
      })}
      {LINES.map((l) => {
        const pts = paths[l.id];
        const m = metrics[l.id];
        const n = 2 + Math.round(l.weight * 25) + (services[l.id] ?? 0);
        const delayedShare = m ? Math.max(0, (100 - m.otp) / 100) * 1.4 : 0;
        return Array.from({ length: n }, (_, j) => {
          const delayed = hash(`${l.id}:${j}`) < delayedShare;
          const speed = l.intercity ? 0.025 : 0.04;
          const phase = (j / n + (delayed ? 0 : t * speed)) % 1;
          const u = phase < 0.5 ? phase * 2 : 2 - phase * 2; // there and back
          const [x, y] = pointAt(pts, delayed ? (hash(`${l.id}:${j}:p`) * 0.9 + 0.05) : u);
          return <circle key={`${l.id}-${j}`} cx={x} cy={y} r={delayed ? 4.5 : 3.6} className={delayed ? "train delayed" : "train"} fill={delayed ? undefined : l.color} />;
        });
      })}
      {Object.values(STATIONS).map((s) => (
        <g key={s.id}>
          <circle cx={s.x} cy={s.y} r={s.major ? 5.5 : 3.5} className="station" />
          {s.major && <text x={s.x + 8} y={s.y - 7} className="station-label">{s.name}</text>}
        </g>
      ))}
    </svg>
  );
}
