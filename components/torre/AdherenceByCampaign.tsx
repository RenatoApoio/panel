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
import type { CampaignAgg } from "@/lib/torre";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";
import type { DrillRequest } from "./DrillContent";

export function AdherenceByCampaign({
  data,
  onDrill,
}: {
  data: CampaignAgg[];
  onDrill: (req: DrillRequest) => void;
}) {
  const c = useThemeColors();
  if (data.length === 0)
    return <p className="grid h-full place-items-center text-sm text-muted">Sin datos para esta selección.</p>;

  const colorFor = (v: number) => (v >= 85 ? c.success : v >= 70 ? c.warning : c.danger);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 4 }}>
        <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="campana"
          tick={{ fill: c.muted, fontSize: 9 }}
          tickLine={false}
          axisLine={{ stroke: c.grid }}
          angle={-25}
          textAnchor="end"
          height={52}
          interval={0}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fill: c.muted, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={36}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          cursor={{ fill: c.grid, opacity: 0.3 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as CampaignAgg;
            return (
              <TooltipBox
                title={p.campana}
                rows={[
                  { label: "Aderencia", value: fPct(p.aderencia), color: colorFor(p.aderencia) },
                  { label: "Agentes", value: fInt(p.agentes) },
                ]}
              />
            );
          }}
        />
        <Bar
          dataKey="aderencia"
          radius={[4, 4, 0, 0]}
          maxBarSize={46}
          className="cursor-pointer"
          onClick={(d: { campana?: string }) =>
            d?.campana &&
            onDrill({
              kind: "campana",
              param: d.campana,
              title: `Campaña: ${d.campana}`,
              subtitle: "Detalle operacional de los agentes de la campaña",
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
