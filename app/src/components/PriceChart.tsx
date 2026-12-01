"use client";

// Minimal SVG price chart: YES probability over time, built from the seed
// price + executed trade prices reconstructed from on-chain transactions.
import { useMemo, useState } from "react";

import { fmtPct } from "@/src/lib/format";

interface Point {
  ts: number;
  price: number;
}

export default function PriceChart({ points, height = 180 }: { points: Point[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 8, r: 44, t: 10, b: 18 };

  const { path, area, dots, x, y } = useMemo(() => {
    const pts = points.length >= 2 ? points : [...points, ...points];
    const t0 = pts[0].ts;
    const t1 = Math.max(pts[pts.length - 1].ts, t0 + 1);
    const xs = (ts: number) => pad.l + ((ts - t0) / (t1 - t0)) * (W - pad.l - pad.r);
    const ys = (p: number) => pad.t + (1 - p) * (H - pad.t - pad.b);
    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${xs(p.ts).toFixed(1)},${ys(p.price).toFixed(1)}`).join(" ");
    const areaPath = `${line} L${xs(pts[pts.length - 1].ts).toFixed(1)},${H - pad.b} L${xs(pts[0].ts).toFixed(1)},${H - pad.b} Z`;
    return { path: line, area: areaPath, dots: pts, x: xs, y: ys };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, H]);

  const last = points[points.length - 1];
  const shown = hover !== null ? dots[hover] : last;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="YES price history chart"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          let best = 0;
          let bestDist = Infinity;
          dots.forEach((p, i) => {
            const d = Math.abs(x(p.ts) - px);
            if (d < bestDist) {
              bestDist = d;
              best = i;
            }
          });
          setHover(best);
        }}
      >
        {[0.25, 0.5, 0.75].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="#1e2a3f" strokeDasharray="3 4" />
            <text x={W - pad.r + 6} y={y(g) + 3} fontSize="10" fill="#8b9bb4">
              {fmtPct(g, 0)}
            </text>
          </g>
        ))}
        <path d={area} fill="#22c55e" opacity="0.12" />
        <path d={path} fill="none" stroke="#22c55e" strokeWidth="2" strokeLinejoin="round" />
        {shown && (
          <circle cx={x(shown.ts)} cy={y(shown.price)} r="4" fill="#22c55e" stroke="#070b12" strokeWidth="1.5" />
        )}
      </svg>
      <div className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>
          {shown
            ? new Date(shown.ts * 1000).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : ""}
        </span>
        <span className="font-mono text-sm text-foreground">
          YES {shown ? fmtPct(shown.price) : "—"}
        </span>
      </div>
    </div>
  );
}
