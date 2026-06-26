"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SupervisorAgg } from "@/lib/torre";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";
import type { DrillRequest } from "./DrillContent";

export function AdherenceBySupervisor({
  data,
  onDrill,
}: {
  data: SupervisorAgg[];
  onDrill: (req: DrillRequest) => void;
}) {
  const c = useThemeColors();
  if (data.length === 0)
    return <p className="grid h-full place-items-center text-sm text-muted">Sin datos para esta selección.</p>;

  const colorFor = (v: number) => (v >= 85 ? c.success : v >= 70 ? c.warning : c.danger);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
        <CartesianGrid stroke={c.grid} strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="number"
          domain={[0, 100]}
          tick={{ fill: c.muted, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${v}%`}
        />
        <YAxis
          type="category"
          dataKey="supervisor"
          tick={{ fill: c.muted, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={92}
        />
        <Tooltip
          cursor={{ fill: c.grid, opacity: 0.3 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as SupervisorAgg;
            return (
              <TooltipBox
                title={p.supervisor}
                rows={[
                  { label: "Aderencia", value: fPct(p.aderencia), color: colorFor(p.aderencia) },
                  { label: "Agentes", value: fInt(p.agentes) },
                  { label: "Alertas", value: fInt(p.alertas) },
                ]}
              />
            );
          }}
        />
        <Bar
          dataKey="aderencia"
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          className="cursor-pointer"
          onClick={(d: { supervisor?: string }) =>
            d?.supervisor &&
            onDrill({
              kind: "supervisor",
              param: d.supervisor,
              title: `Supervisor: ${d.supervisor}`,
              subtitle: "Detalle operacional de todos sus agentes",
            })
          }
        >
          {data.map((d, i) => (
            <Cell key={i} fill={colorFor(d.aderencia)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
