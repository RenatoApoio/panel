"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EvolutionPoint } from "@/lib/torre";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";

export function StatusEvolution({ data }: { data: EvolutionPoint[] }) {
  const c = useThemeColors();
  if (data.length === 0)
    return <p className="grid h-full place-items-center text-sm text-muted">Sin datos para esta selección.</p>;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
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
            <YAxis tick={{ fill: c.muted, fontSize: 10 }} tickLine={false} axisLine={false} width={32} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as EvolutionPoint;
                return (
                  <TooltipBox
                    title={p.label}
                    rows={[
                      { label: "Productivos", value: fInt(p.productivos), color: c.success },
                      { label: "En pausa", value: fInt(p.pausa), color: c.warning },
                      { label: "Sin actividad", value: fInt(p.sinActividad), color: c.muted },
                    ]}
                  />
                );
              }}
            />
            <Area type="monotone" dataKey="productivos" stackId="s" stroke={c.success} fill={c.success} fillOpacity={0.35} />
            <Area type="monotone" dataKey="pausa" stackId="s" stroke={c.warning} fill={c.warning} fillOpacity={0.35} />
            <Area type="monotone" dataKey="sinActividad" stackId="s" stroke={c.muted} fill={c.muted} fillOpacity={0.2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-[0.64rem] text-muted">
        <Legend color={c.success} label="Productivos" />
        <Legend color={c.warning} label="En pausa" />
        <Legend color={c.muted} label="Sin actividad" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: color, opacity: 0.5 }} />
      {label}
    </span>
  );
}
