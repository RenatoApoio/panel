"use client";

import { useMemo } from "react";
import { useFilters } from "@/lib/filters";
import { useDaily } from "@/lib/dailyFilters";
import { getDaySeries, currentSlotIndex, todayStr, WEEKDAY_LABEL } from "@/lib/daily";
import { Card } from "../ui/Card";
import { StaffingChart } from "../daily/StaffingChart";
import { WFMTable } from "./WFMTable";
import { fInt, fPct } from "@/lib/format";

export function WFMView() {
  const { filters } = useFilters();
  const { dateStr, isToday, now, setDate, version } = useDaily();

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const series = useMemo(
    () => getDaySeries(dateStr, filters, "ALL", 2),
    [dateStr, filters.serviceId, filters.campaignIds, version],
  );
  const cutoff = isToday ? currentSlotIndex(now) : 47;
  const wd = WEEKDAY_LABEL[new Date(`${dateStr}T00:00:00`).getDay()];

  const tFore = series.reduce((s, r) => s + r.forecast, 0);
  const tReal = series.reduce((s, r) => s + r.rec, 0);
  const prog = series.reduce((s, r) => s + r.hcProg, 0);
  const log = series.reduce((s, r) => s + r.hcReal, 0);
  const foreDev = tFore > 0 ? ((tReal - tFore) / tFore) * 100 : 0;
  const aderEscala = prog > 0 ? (log / prog) * 100 : 0;
  const campLabel =
    filters.campaignIds.length === 0
      ? "Todas las campañas"
      : filters.campaignIds.length === 1
        ? filters.campaignIds[0]
        : `${filters.campaignIds.length} campañas`;
  const svcLabel = filters.serviceId === "ALL" ? "Todos los clientes" : filters.serviceId;

  const kpis: { label: string; value: string; sub: string; tone: "ok" | "warn" | "bad" }[] = [
    { label: "Forecast WFM", value: fInt(tFore), sub: "recibidas previstas", tone: "ok" },
    { label: "Recibidas real", value: fInt(tReal), sub: `${foreDev >= 0 ? "+" : ""}${foreDev.toFixed(0)}% vs forecast`, tone: Math.abs(foreDev) >= 10 ? "warn" : "ok" },
    { label: "HC programado", value: String(Math.max(...series.map((r) => r.hcProg), 0)), sub: "pico de escala", tone: "ok" },
    { label: "Aderencia escala", value: fPct(aderEscala), sub: "HC logado / programado", tone: aderEscala < 90 ? "bad" : "ok" },
  ];

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* controls */}
      <div className="flex shrink-0 flex-wrap items-end gap-x-4 gap-y-2 rounded-2xl border border-border bg-surface/70 p-3 shadow-card backdrop-blur">
        <label className="flex flex-col gap-1">
          <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">Fecha</span>
          <input
            type="date"
            value={dateStr}
            max={todayStr}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm font-medium text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
        </label>
        <div className="flex flex-col gap-0.5">
          <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">Selección</span>
          <span className="text-sm font-medium text-text">{wd} · {svcLabel} · {campLabel}</span>
        </div>
        <span className="ml-auto rounded-full bg-primary/10 px-3 py-1 text-[0.66rem] font-semibold text-primary">
          Conferencia WFM · datos por 30 min y campaña
        </span>
      </div>

      {tFore === 0 && (
        <div className="shrink-0 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning">
          La base <b>WFM</b> (forecast + HC programado) aún no está disponible en el GCP — se mostrará aquí cuando la fuente exista. La columna <b>Real</b> ya refleja datos del Gold.
        </div>
      )}

      {/* KPI row */}
      <div className="grid shrink-0 grid-cols-2 gap-2.5 lg:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`rounded-xl border bg-surface px-3.5 py-2.5 shadow-card ${
              k.tone === "bad" ? "border-danger/40" : k.tone === "warn" ? "border-warning/40" : "border-border"
            }`}
          >
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted">{k.label}</span>
            <div className="tnum font-display text-[1.4rem] font-bold leading-none text-text">{k.value}</div>
            <span className="text-[0.66rem] text-muted">{k.sub}</span>
          </div>
        ))}
      </div>

      {/* main */}
      <div className="grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12 lg:overflow-hidden">
        <Card
          title="Programación WFM por franja"
          subtitle="Forecast vs real · HC programado vs logado · cobertura"
          className="min-h-[320px] lg:col-span-7"
        >
          <WFMTable series={series} />
        </Card>
        <Card
          title="Dotación · WFM programado vs logado"
          subtitle="HC programado (WFM) vs HC logado vs demanda real"
          className="min-h-[320px] lg:col-span-5"
        >
          <StaffingChart series={series} cutoff={cutoff} isToday={isToday} />
        </Card>
      </div>
    </div>
  );
}
