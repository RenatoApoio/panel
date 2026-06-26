"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useFilters } from "@/lib/filters";
import { getTips } from "@/lib/data";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export function TipsChart() {
  const { filters } = useFilters();
  const c = useThemeColors();
  const tips = getTips(filters);
  const total = tips.reduce((s, t) => s + t.count, 0) || 1;
  const palette = [c.chart1, c.chart2, c.chart3, c.chart4, c.chart5];
  const data = tips.map((t, i) => ({
    name: t.label,
    count: t.count,
    pct: (t.count / total) * 100,
    fill: palette[i % palette.length],
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        layout="vertical"
        data={data}
        margin={{ top: 2, right: 16, left: 4, bottom: 2 }}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={150}
          tick={{ fill: c.muted, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ fill: c.muted, opacity: 0.08 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(payload[0]?.payload?.name)}
                rows={[
                  { label: "Atendidas", value: fInt(Number(payload[0]?.payload?.count)) },
                  { label: "Participación", value: fPct(Number(payload[0]?.payload?.pct)) },
                ]}
              />
            ) : null
          }
        />
        <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={20}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.fill} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
