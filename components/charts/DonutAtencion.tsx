"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useFilters } from "@/lib/filters";
import { getKpis } from "@/lib/data";
import { atencionPct } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt, fPct } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export function DonutAtencion() {
  const { filters } = useFilters();
  const c = useThemeColors();
  const k = getKpis(filters);
  const at = atencionPct(k);
  const data = [
    { name: "Atendidas", value: k.atendidas, fill: c.chart2 },
    { name: "Abandonadas", value: k.abandonadas, fill: c.danger },
  ];

  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            innerRadius="62%"
            outerRadius="92%"
            paddingAngle={2}
            stroke="none"
            startAngle={90}
            endAngle={-270}
          >
            {data.map((d, i) => (
              <Cell key={i} fill={d.fill} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  rows={payload.map((p) => ({
                    label: String(p.name),
                    value: fInt(Number(p.value)),
                    color: (p.payload as { fill?: string })?.fill,
                  }))}
                />
              ) : null
            }
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-display text-2xl font-bold text-text">
          {fPct(at)}
        </span>
        <span className="text-[0.66rem] uppercase tracking-wider text-muted">
          Atención
        </span>
      </div>
    </div>
  );
}
