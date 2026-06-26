"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { StatusSlice } from "@/lib/torre";
import { useThemeColors } from "@/lib/useThemeColors";
import { fInt } from "@/lib/format";
import { TooltipBox } from "../charts/ChartTooltip";
import type { DrillRequest } from "./DrillContent";

export function StatusDonut({
  data,
  onDrill,
}: {
  data: StatusSlice[];
  onDrill: (req: DrillRequest) => void;
}) {
  const c = useThemeColors();

  const colorFor = (s: StatusSlice): string => {
    switch (s.cat) {
      case "disponible": return c.success;
      case "conectado": return c.chart2;
      case "pausa":
      case "improductivo": return c.warning;
      case "sinLogin": return c.danger;
      default: return c.muted;
    }
  };

  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0)
    return <p className="grid h-full place-items-center text-sm text-muted">Sin datos para esta selección.</p>;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="55%"
              outerRadius="80%"
              paddingAngle={2}
              stroke="none"
              onClick={(_, i) =>
                onDrill({
                  kind: "status",
                  param: data[i].key,
                  title: `Estado: ${data[i].label}`,
                  subtitle: "Registros de tab_estado_agente que originan el total",
                })
              }
              className="cursor-pointer"
            >
              {data.map((s, i) => (
                <Cell key={i} fill={colorFor(s)} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as StatusSlice;
                return (
                  <TooltipBox
                    title={p.label}
                    rows={[
                      { label: "Agentes", value: fInt(p.value), color: colorFor(p) },
                      { label: "% del total", value: `${((p.value / total) * 100).toFixed(1)} %` },
                    ]}
                  />
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[0.64rem] text-muted">
        {data.map((s, i) => (
          <button
            key={i}
            onClick={() =>
              onDrill({
                kind: "status",
                param: s.key,
                title: `Estado: ${s.label}`,
                subtitle: "Registros de tab_estado_agente que originan el total",
              })
            }
            className="flex items-center gap-1.5 hover:text-text"
          >
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: colorFor(s) }} />
            {s.label} ({fInt(s.value)})
          </button>
        ))}
      </div>
    </div>
  );
}
