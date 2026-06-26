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
import { useFilters } from "@/lib/filters";
import { getFranjas } from "@/lib/data";
import { atencionPct } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export function FranjaChart() {
  const { filters } = useFilters();
  const c = useThemeColors();
  const data = getFranjas(filters).map((f) => ({
    name: f.tramo.slice(0, 5), // start time
    full: f.tramo,
    Recibidas: f.recibidas,
    Atencion: Number(atencionPct(f).toFixed(1)),
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 10, right: 6, left: -8, bottom: 0 }}>
        <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fill: c.muted, fontSize: 9.5 }}
          tickLine={false}
          axisLine={{ stroke: c.grid }}
          interval={3}
          angle={-35}
          textAnchor="end"
          height={38}
        />
        <YAxis
          yAxisId="vol"
          tick={{ fill: c.muted, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={40}
        />
        <YAxis
          yAxisId="pct"
          orientation="right"
          domain={[0, 100]}
          tickFormatter={(v) => `${v}%`}
          tick={{ fill: c.muted, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={38}
        />
        <Tooltip
          cursor={{ fill: c.muted, opacity: 0.08 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(payload[0]?.payload?.full ?? "")}
                rows={[
                  { label: "Recibidas", value: fInt(Number(payload[0]?.payload?.Recibidas)), color: c.chart2 },
                  { label: "% Atención", value: fPct(Number(payload[0]?.payload?.Atencion)), color: c.chart3 },
                ]}
              />
            ) : null
          }
        />
        <Bar yAxisId="vol" dataKey="Recibidas" fill={c.chart2} radius={[3, 3, 0, 0]} maxBarSize={18} />
        <Line
          yAxisId="pct"
          type="monotone"
          dataKey="Atencion"
          stroke={c.chart3}
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
