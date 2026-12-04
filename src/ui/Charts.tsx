// Simple 2D charts drawn as inline SVG.
import type { Snapshot } from "../engine/types";

export interface Series {
  label: string;
  key: keyof Snapshot;
  color: string;
}

export function LineChart({ data, series, min, max, height = 160 }: {
  data: Snapshot[]; series: Series[]; min?: number; max?: number; height?: number;
}) {
  const width = 600;
  const pad = { l: 34, r: 8, t: 8, b: 20 };
  if (data.length < 2) return <p className="muted">Not enough history yet.</p>;
  const values = data.flatMap((d) => series.map((s) => d[s.key] as number));
  const lo = min ?? Math.floor(Math.min(...values) / 10) * 10;
  const hi = max ?? Math.ceil(Math.max(...values) / 10) * 10;
  const span = hi - lo || 1;
  const x = (i: number) => pad.l + (i / (data.length - 1)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / span) * (height - pad.t - pad.b);
  const ticks = [lo, lo + span / 2, hi];
  const years = data.map((d, i) => [d.date, i] as const).filter(([d]) => d.month === 1);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={pad.l - 4} y={y(t) + 4} textAnchor="end" className="axis">{Math.round(t)}</text>
          </g>
        ))}
        {years.map(([d, i]) => (
          <text key={i} x={x(i)} y={height - 4} textAnchor="middle" className="axis">{`'${String(d.year).slice(2)}`}</text>
        ))}
        {series.map((s) => (
          <polyline
            key={String(s.key)}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            points={data.map((d, i) => `${x(i)},${y(d[s.key] as number)}`).join(" ")}
          />
        ))}
      </svg>
      <div className="legend">
        {series.map((s) => <span key={String(s.key)}><i style={{ background: s.color }} />{s.label}</span>)}
      </div>
    </div>
  );
}

export function Bar({ value, max = 100, tone }: { value: number; max?: number; tone?: string }) {
  return <div className="meter"><div className={tone} style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} /></div>;
}
