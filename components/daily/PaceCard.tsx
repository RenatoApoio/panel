"use client";

import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayStats } from "@/lib/dayStats";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";

export function PaceCard({ stats, isToday }: { stats: DayStats; isToday: boolean }) {
  const c = useThemeColors();
  const projDev =
    stats.baselineFullRec > 0
      ? ((stats.projRec - stats.baselineFullRec) / stats.baselineFullRec) * 100
      : 0;
  const tone = Math.abs(projDev) < 10 ? c.success : Math.abs(projDev) < 25 ? c.warning : c.danger;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[0.62rem] uppercase tracking-wider text-muted">
            {isToday ? "Proyección cierre" : "Total del día"}
          </div>
          <div className="tnum font-display text-xl font-bold text-text">{fInt(stats.projRec)}</div>
          <div className="tnum text-[0.66rem]" style={{ color: tone }}>
            {projDev >= 0 ? "▲" : "▼"} {Math.abs(projDev).toFixed(0)}% vs esperado {fInt(stats.baselineFullRec)}
          </div>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <div className="text-[0.62rem] uppercase tracking-wider text-muted">Ritmo actual</div>
          <div className="tnum font-display text-xl font-bold text-text">
            {fInt(stats.rec)}<span className="text-sm font-medium text-muted"> / {fInt(stats.recBase)}</span>
          </div>
          <div className="text-[0.66rem] text-muted">acumulado vs esperado al momento</div>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={stats.pace} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c.chart1} stopOpacity={0.28} />
                <stop offset="100%" stopColor={c.chart1} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fill: c.muted, fontSize: 9 }} tickLine={false} axisLine={{ stroke: c.grid }} interval={5} />
            <YAxis tick={{ fill: c.muted, fontSize: 9 }} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => fInt(v)} />
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(payload[0]?.payload?.label)}
                    rows={[
                      { label: "Acumulado real", value: payload[0]?.payload?.actual == null ? "—" : fInt(Number(payload[0].payload.actual)), color: c.chart1 },
                      { label: "Esperado", value: fInt(Number(payload[0]?.payload?.baseline)), color: c.chart3 },
                    ]}
                  />
                ) : null
              }
            />
            <Area type="monotone" dataKey="baseline" stroke={c.chart3} strokeWidth={1.6} strokeDasharray="5 4" fill="none" />
            <Area type="monotone" dataKey="actual" stroke={c.chart1} strokeWidth={2.4} fill="url(#paceFill)" connectNulls={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
