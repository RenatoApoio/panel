"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SlotRow } from "@/lib/daily";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";

export function StaffingChart({
  series,
  cutoff,
  isToday,
}: {
  series: SlotRow[];
  cutoff: number;
  isToday: boolean;
}) {
  const c = useThemeColors();
  const data = series.map((r, i) => ({
    label: r.label,
    full: r.full,
    HCProg: r.hcProg,
    HCReal: isToday && i > cutoff ? null : r.hcReal,
    Recibidas: isToday && i > cutoff ? null : r.rec,
  }));

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: c.muted, fontSize: 9 }} tickLine={false} axisLine={{ stroke: c.grid }} interval={3} angle={-35} textAnchor="end" height={34} />
            <YAxis yAxisId="hc" tick={{ fill: c.muted, fontSize: 10 }} tickLine={false} axisLine={false} width={28} />
            <YAxis yAxisId="vol" orientation="right" tick={{ fill: c.muted, fontSize: 10 }} tickLine={false} axisLine={false} width={36} tickFormatter={(v) => fInt(v)} />
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(payload[0]?.payload?.full)}
                    rows={[
                      { label: "HC programado (WFM)", value: fInt(Number(payload[0]?.payload?.HCProg)), color: c.chart5 },
                      { label: "HC logado (real)", value: payload[0]?.payload?.HCReal == null ? "—" : fInt(Number(payload[0]?.payload?.HCReal)), color: c.chart2 },
                      { label: "Recibidas", value: payload[0]?.payload?.Recibidas == null ? "—" : fInt(Number(payload[0]?.payload?.Recibidas)), color: c.chart1 },
                    ]}
                  />
                ) : null
              }
            />
            <Bar yAxisId="hc" dataKey="HCProg" fill={c.chart5} fillOpacity={0.45} radius={[2, 2, 0, 0]} maxBarSize={16} />
            <Bar yAxisId="hc" dataKey="HCReal" fill={c.chart2} radius={[2, 2, 0, 0]} maxBarSize={16} />
            <Line yAxisId="vol" type="monotone" dataKey="Recibidas" stroke={c.chart1} strokeWidth={2.2} dot={false} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[0.64rem] text-muted">
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-3 rounded-sm" style={{ background: c.chart5, opacity: 0.5 }} /> HC programado</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-3 rounded-sm" style={{ background: c.chart2 }} /> HC logado</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: c.chart1 }} /> Recibidas</span>
      </div>
    </div>
  );
}
