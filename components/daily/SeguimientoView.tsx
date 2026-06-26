"use client";

import { useMemo } from "react";
import { useFilters } from "@/lib/filters";
import { useDaily } from "@/lib/dailyFilters";
import { getDaySeries, currentSlotIndex } from "@/lib/daily";
import { computeDayStats } from "@/lib/dayStats";
import { Card } from "../ui/Card";
import { DayControls } from "./DayControls";
import { VerdictCards } from "./VerdictCards";
import { IntradayChart } from "./IntradayChart";
import { PaceCard } from "./PaceCard";
import { DeviationList } from "./DeviationList";
import { StaffingChart } from "./StaffingChart";
import { AgentTable } from "./AgentTable";
import { DayInsights } from "./DayInsights";

export function SeguimientoView() {
  const { filters } = useFilters();
  const { dateStr, weeks, agentId, isToday, now, version, loading } = useDaily();

  const nowIndex = isToday ? currentSlotIndex(now) : 47;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const series = useMemo(
    () => getDaySeries(dateStr, filters, agentId, weeks),
    [dateStr, filters.serviceId, filters.campaignIds, agentId, weeks, version],
  );
  // staffing/WFM is operation-level (not per agent)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const scopeSeries = useMemo(
    () => (agentId === "ALL" ? series : getDaySeries(dateStr, filters, "ALL", weeks)),
    [dateStr, filters.serviceId, filters.campaignIds, weeks, series, agentId, version],
  );
  const hasData = series.some((r) => r.rec > 0);

  const stats = useMemo(
    () => computeDayStats(series, nowIndex, isToday),
    [series, nowIndex, isToday],
  );

  const cutoff = stats.cutoff;
  const agentScope = agentId === "ALL";

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-hidden">
      <div className="shrink-0 rounded-2xl border border-border bg-surface/70 p-3 shadow-card backdrop-blur">
        <DayControls />
      </div>

      <div className="shrink-0">
        <VerdictCards verdicts={stats.verdicts} />
      </div>

      {!loading && !hasData && (
        <div className="shrink-0 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning">
          Sin datos para <b>{dateStr}</b> con esta selección. Probá otra fecha o quitá filtros.
        </div>
      )}

      <div className="thin-scroll grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:auto-rows-[minmax(230px,auto)] lg:grid-cols-12 lg:overflow-y-auto lg:pr-1">
        <Card
          title="Curva intradiaria · real vs banda normal"
          subtitle="Banda P25–P75 del mismo día · línea esperada · WFM forecast"
          className="min-h-[260px] lg:col-span-8 lg:row-span-2"
        >
          <IntradayChart series={series} cutoff={cutoff} isToday={isToday} />
        </Card>

        <Card title="Ritmo y proyección" className="min-h-[200px] lg:col-span-4">
          <PaceCard stats={stats} isToday={isToday} />
        </Card>

        <Card title="Alertas del día" className="min-h-[200px] lg:col-span-4">
          <DayInsights series={series} stats={stats} cutoff={cutoff} isToday={isToday} />
        </Card>

        <Card
          title={agentScope ? "Dotación · WFM programado vs logado" : "Dotación (operación)"}
          subtitle="HC programado (WFM) vs HC logado vs demanda"
          className="min-h-[220px] lg:col-span-5"
        >
          <StaffingChart series={scopeSeries} cutoff={cutoff} isToday={isToday} />
        </Card>

        <Card title="Franjas fuera de lo normal" className="min-h-[220px] lg:col-span-3">
          <DeviationList series={series} cutoff={cutoff} isToday={isToday} />
        </Card>

        <Card title="Analistas · hoy vs su histórico" className="min-h-[220px] lg:col-span-4">
          <AgentTable cutoff={cutoff} />
        </Card>
      </div>
    </div>
  );
}
