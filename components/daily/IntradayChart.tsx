"use client";

import { useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SlotRow } from "@/lib/daily";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";

type MetricKey = "rec" | "ate" | "aband" | "sla";
const METRICS: {
  key: MetricKey;
  label: string;
  actual: (r: SlotRow) => number;
  base: (r: SlotRow) => number;
  band?: boolean;
  wfm?: boolean;
  pct?: boolean;
  goal?: number;
}[] = [
  { key: "rec", label: "Recibidas", actual: (r) => r.rec, base: (r) => r.recMed, band: true, wfm: true },
  { key: "ate", label: "Atendidas", actual: (r) => r.ate, base: (r) => r.ateMed },
  { key: "aband", label: "Abandonadas", actual: (r) => r.aband, base: (r) => r.abandMed },
  { key: "sla", label: "% SLA 150", actual: (r) => r.slaPct, base: (r) => r.slaMed, pct: true, goal: 80 },
];

export function IntradayChart({
  series,
  cutoff,
  isToday,
}: {
  series: SlotRow[];
  cutoff: number;
  isToday: boolean;
}) {
  const c = useThemeColors();
  const [mk, setMk] = useState<MetricKey>("rec");
  const m = METRICS.find((x) => x.key === mk)!;
  const fmt = m.pct ? (v: number) => fPct(v) : (v: number) => fInt(v);

  const data = series.map((r, i) => ({
    label: r.label,
    full: r.full,
    actual: isToday && i > cutoff ? null : Number(m.actual(r).toFixed(m.pct ? 1 : 0)),
    base: Number(m.base(r).toFixed(m.pct ? 1 : 0)),
    low: r.recBandLow,
    range: r.recBandRange,
    forecast: r.forecast,
  }));
  const nowLabel = isToday && cutoff < 31 ? series[cutoff]?.label : null;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 flex flex-wrap gap-1">
        {METRICS.map((x) => (
          <button
            key={x.key}
            onClick={() => setMk(x.key)}
            className={`rounded-md px-2 py-0.5 text-[0.7rem] font-semibold transition ${
              mk === x.key ? "bg-primary text-primary-fg" : "text-muted hover:text-text"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: c.muted, fontSize: 9.5 }}
              tickLine={false}
              axisLine={{ stroke: c.grid }}
              interval={3}
              angle={-35}
              textAnchor="end"
              height={36}
            />
            <YAxis
              tick={{ fill: c.muted, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={42}
              tickFormatter={(v) => (m.pct ? `${v}%` : fInt(v))}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0]?.payload as (typeof data)[number];
                const rows = [
                  { label: "Real", value: p.actual == null ? "—" : fmt(p.actual), color: c.chart1 },
                  { label: "Esperado (hist.)", value: fmt(p.base), color: c.chart3 },
                ];
                if (m.band) rows.push({ label: "Banda P25–P75", value: `${fInt(p.low)}–${fInt(p.low + p.range)}`, color: c.chart2 });
                if (m.wfm) rows.push({ label: "WFM forecast", value: fInt(p.forecast), color: c.chart5 });
                return <TooltipBox title={p.full} rows={rows} />;
              }}
            />
            {m.band && (
              <>
                <Area dataKey="low" stackId="band" stroke="none" fill="transparent" isAnimationActive={false} />
                <Area
                  dataKey="range"
                  stackId="band"
                  stroke="none"
                  fill={c.chart2}
                  fillOpacity={0.18}
                  isAnimationActive={false}
                />
              </>
            )}
            {m.goal != null && (
              <ReferenceLine y={m.goal} stroke={c.success} strokeDasharray="4 4" />
            )}
            {nowLabel && (
              <ReferenceLine
                x={nowLabel}
                stroke={c.accent}
                strokeWidth={1.5}
                label={{ value: "ahora", fill: c.accent, fontSize: 10, position: "top" }}
              />
            )}
            <Line type="monotone" dataKey="base" stroke={c.chart3} strokeWidth={2} strokeDasharray="5 4" dot={false} />
            {m.wfm && (
              <Line type="monotone" dataKey="forecast" stroke={c.chart5} strokeWidth={1.5} strokeDasharray="2 3" dot={false} />
            )}
            <Line type="monotone" dataKey="actual" stroke={c.chart1} strokeWidth={2.6} dot={false} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.64rem] text-muted">
        <Legend color={c.chart1} label="Real" />
        <Legend color={c.chart3} label="Esperado (mediana hist.)" dash />
        {m.band && <Legend color={c.chart2} label="Banda normal P25–P75" area />}
        {m.wfm && <Legend color={c.chart5} label="WFM forecast" dash />}
      </div>
    </div>
  );
}

function Legend({ color, label, dash, area }: { color: string; label: string; dash?: boolean; area?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      {area ? (
        <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: color, opacity: 0.3 }} />
      ) : (
        <span
          className="inline-block h-0.5 w-4"
          style={{ background: dash ? `repeating-linear-gradient(90deg,${color} 0 4px,transparent 4px 7px)` : color }}
        />
      )}
      {label}
    </span>
  );
}
