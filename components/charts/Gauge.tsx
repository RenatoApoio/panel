"use client";

import { useFilters } from "@/lib/filters";
import { getKpis } from "@/lib/data";
import { slaPct } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";

const GOAL = 80; // % SLA 150 target

export function SlaGauge() {
  const { filters } = useFilters();
  const c = useThemeColors();
  const value = slaPct(getKpis(filters));

  // 270° arc, starting at 135°
  const start = 135;
  const sweep = 270;
  const r = 52;
  const cx = 70;
  const cy = 66;
  // Redondeo a 3 decimales: la trigonometría difiere en el último dígito entre
  // Node (SSR) y el navegador, lo que provoca un hydration mismatch en el SVG.
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const polar = (angleDeg: number) => {
    const a = (angleDeg * Math.PI) / 180;
    return { x: round(cx + r * Math.cos(a)), y: round(cy + r * Math.sin(a)) };
  };
  const arcPath = (fromPct: number, toPct: number) => {
    const a0 = start + (sweep * fromPct) / 100;
    const a1 = start + (sweep * toPct) / 100;
    const p0 = polar(a0);
    const p1 = polar(a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`;
  };
  const reached = Math.min(100, Math.max(0, value));
  const tone = value >= GOAL ? c.success : value >= GOAL - 12 ? c.warning : c.danger;

  return (
    <div className="flex h-full flex-col items-center justify-center">
      <svg viewBox="0 0 140 120" className="w-full max-w-[180px]">
        <path d={arcPath(0, 100)} fill="none" stroke={c.grid} strokeWidth="11" strokeLinecap="round" />
        <path d={arcPath(0, reached)} fill="none" stroke={tone} strokeWidth="11" strokeLinecap="round" />
        {/* goal tick */}
        <circle {...polar(start + (sweep * GOAL) / 100)} r="3" fill={c.text} />
        <text x={cx} y={cy - 2} textAnchor="middle" className="tnum" style={{ fill: c.text, fontSize: 26, fontWeight: 700 }}>
          {value.toFixed(1)}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" style={{ fill: c.muted, fontSize: 11 }}>
          % SLA 150
        </text>
      </svg>
      <p className="mt-1 text-center text-[0.72rem] text-muted">
        Meta <span className="font-semibold text-text">{GOAL}%</span> ·{" "}
        <span style={{ color: tone }} className="font-semibold">
          {value >= GOAL ? "Cumplida" : `${(GOAL - value).toFixed(1)} pts abajo`}
        </span>
      </p>
    </div>
  );
}
