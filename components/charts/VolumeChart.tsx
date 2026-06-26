"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useFilters } from "@/lib/filters";
import { getMonthly } from "@/lib/data";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fMil } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export function VolumeChart() {
  const { filters } = useFilters();
  const c = useThemeColors();
  const data = getMonthly(filters).map((m) => ({
    name: m.monthLabel.slice(0, 3),
    Recibidas: m.recibidas,
    Atendidas: m.atendidas,
    Abandonadas: m.abandonadas,
  }));

  const series = [
    { key: "Recibidas", color: c.chart1 },
    { key: "Atendidas", color: c.chart2 },
    { key: "Abandonadas", color: c.danger },
  ];

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fill: c.muted, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: c.grid }}
        />
        <YAxis
          tickFormatter={(v) => fMil(v)}
          tick={{ fill: c.muted, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip
          cursor={{ fill: c.muted, opacity: 0.08 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(label)}
                rows={payload.map((p) => ({
                  label: String(p.name),
                  value: fInt(Number(p.value)),
                  color: p.color,
                }))}
              />
            ) : null
          }
        />
        <Legend
          iconType="circle"
          wrapperStyle={{ fontSize: 11, color: c.muted }}
          formatter={(v) => <span style={{ color: c.muted }}>{v}</span>}
        />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[3, 3, 0, 0]} maxBarSize={26} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
