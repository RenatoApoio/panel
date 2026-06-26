"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useFilters } from "@/lib/filters";
import { getMonthly } from "@/lib/data";
import { useThemeColors } from "@/lib/useThemeColors";
import { fHMS } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export function TrendChart() {
  const { filters } = useFilters();
  const c = useThemeColors();
  const data = getMonthly(filters).map((m) => ({
    name: m.monthLabel.slice(0, 3),
    TME: m.tmeSec,
    TMO: m.tmoSec,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 14, right: 12, left: -8, bottom: 0 }}>
        <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fill: c.muted, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: c.grid }}
        />
        <YAxis
          tickFormatter={(v) => fHMS(v).replace(/^0:/, "")}
          tick={{ fill: c.muted, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <Tooltip
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(label)}
                rows={payload.map((p) => ({
                  label: String(p.name),
                  value: fHMS(Number(p.value)),
                  color: p.color,
                }))}
              />
            ) : null
          }
        />
        <Line
          type="monotone"
          dataKey="TMO"
          stroke={c.chart1}
          strokeWidth={2.5}
          dot={{ r: 3, fill: c.chart1 }}
          activeDot={{ r: 5 }}
        />
        <Line
          type="monotone"
          dataKey="TME"
          stroke={c.chart2}
          strokeWidth={2.5}
          dot={{ r: 3, fill: c.chart2 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
