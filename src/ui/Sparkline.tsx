// Tiny 2D trend line drawn as inline SVG.
export function Sparkline({ values, max = 100, min = 0, width = 90, height = 24 }: {
  values: number[]; max?: number; min?: number; width?: number; height?: number;
}) {
  const pts = values.slice(-36);
  if (pts.length < 2) return <svg width={width} height={height} />;
  const lo = Math.max(min, Math.min(...pts) - 5);
  const hi = Math.min(max, Math.max(...pts) + 5);
  const span = hi - lo || 1;
  const path = pts
    .map((v, i) => `${(i / (pts.length - 1)) * width},${height - ((v - lo) / span) * (height - 2) - 1}`)
    .join(" ");
  return (
    <svg width={width} height={height} className="spark" aria-hidden>
      <polyline points={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
