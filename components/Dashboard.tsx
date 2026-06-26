"use client";

import { useState } from "react";
import { useFilters } from "@/lib/filters";
import { FilterBar } from "./FilterBar";
import { KpiStrip } from "./KpiStrip";
import { ThemeToggle } from "./ui/ThemeToggle";
import { Card } from "./ui/Card";
import { TrendChart } from "./charts/TrendChart";
import { VolumeChart } from "./charts/VolumeChart";
import { FranjaChart } from "./charts/FranjaChart";
import { TipsChart } from "./charts/TipsChart";
import { SlaGauge } from "./charts/Gauge";
import { DonutAtencion } from "./charts/DonutAtencion";
import { Heatmap } from "./charts/Heatmap";
import { InsightsPanel } from "./InsightsPanel";
import { MonthlyTable } from "./tables/MonthlyTable";
import { FranjaTable } from "./tables/FranjaTable";
import { SeguimientoView } from "./daily/SeguimientoView";
import { WFMView } from "./wfm/WFMView";
import { TorreView } from "./torre/TorreView";

const VIEWS = [
  { id: "resumen", label: "Resumen" },
  { id: "torre", label: "Torre de Control" },
  { id: "dia", label: "Seguimiento" },
  { id: "wfm", label: "WFM" },
  { id: "franja", label: "Por Franja" },
  { id: "mapa", label: "Mapa de Calor" },
  { id: "tip", label: "Tipificaciones" },
  { id: "detalle", label: "Detalle" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

function periodLabel(f: ReturnType<typeof useFilters>["filters"]) {
  const svc = f.serviceId === "ALL" ? "Todos los clientes" : f.serviceId;
  const periodo =
    f.periods.length === 0
      ? "Todo el período"
      : f.periods.length <= 2
        ? [...f.periods].sort().join(" · ")
        : `${f.periods.length} períodos`;
  return `${svc} · ${periodo}`;
}

export function Dashboard() {
  const { filters, loading, empty } = useFilters();
  const [view, setView] = useState<ViewId>("resumen");
  const aggView = view !== "dia" && view !== "wfm";

  return (
    <div className="app-backdrop flex min-h-dvh flex-col gap-3 overflow-y-auto p-3 lg:h-dvh lg:min-h-0 lg:overflow-hidden lg:p-4">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-fg shadow-card">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 17l5-5 4 3 7-8" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="20" cy="6" r="1.6" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h1 className="font-display text-base font-bold leading-tight text-text">
              SkyTel · Contact Center Analytics
            </h1>
            <p className="text-[0.7rem] text-muted">{periodLabel(filters)}</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      {/* Controls: filters + view tabs */}
      <div className="relative z-50 flex shrink-0 flex-col gap-3 rounded-2xl border border-border bg-surface/70 p-3 shadow-card backdrop-blur xl:flex-row xl:items-end xl:justify-between">
        <div className="xl:max-w-2xl xl:flex-1">
          <FilterBar />
        </div>
        <nav className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface-2 p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={`rounded-lg px-3 py-1.5 text-[0.78rem] font-semibold transition ${
                view === v.id
                  ? "bg-primary text-primary-fg shadow-sm"
                  : "text-muted hover:text-text"
              }`}
            >
              {v.label}
            </button>
          ))}
        </nav>
      </div>

      {/* status banner (aggregate tabs) */}
      {aggView && loading && (
        <div className="shrink-0 rounded-xl border border-border bg-surface-2 px-4 py-1.5 text-[0.78rem] text-muted">
          Cargando datos del BigQuery…
        </div>
      )}
      {aggView && !loading && empty && (
        <div className="shrink-0 rounded-xl border border-warning/40 bg-warning/10 px-4 py-1.5 text-[0.78rem] text-warning">
          Sin datos en el GCP para esta selección. Ajustá los filtros (año/mes/servicio/campaña).
        </div>
      )}

      {/* KPI strip — solo en Resumen */}
      {view === "resumen" && (
        <div className="shrink-0">
          <KpiStrip />
        </div>
      )}

      {/* Main view */}
      <main className="flex flex-col lg:min-h-0 lg:flex-1">
        {view === "resumen" && <ResumenView />}
        {view === "torre" && <TorreView />}
        {view === "dia" && <SeguimientoView />}
        {view === "wfm" && <WFMView />}
        {view === "franja" && <FranjaView />}
        {view === "mapa" && <MapaView />}
        {view === "tip" && <TipView />}
        {view === "detalle" && <DetalleView />}
      </main>
    </div>
  );
}

const gridCls =
  "grid grid-cols-1 gap-3 lg:h-full lg:min-h-0 lg:grid-cols-12 lg:grid-rows-2 lg:overflow-hidden";

function ResumenView() {
  return (
    <div className={gridCls}>
      <Card title="Tendencia TME / TMO" subtitle="Tiempos medios por mes" className="min-h-[220px] lg:col-span-5">
        <TrendChart />
      </Card>
      <Card title="Volumen mensual" subtitle="Recibidas · Atendidas · Abandonadas" className="min-h-[220px] lg:col-span-4">
        <VolumeChart />
      </Card>
      <Card title="Atención" className="min-h-[220px] lg:col-span-3">
        <DonutAtencion />
      </Card>
      <Card title="Insights" className="min-h-[200px] lg:col-span-5">
        <InsightsPanel />
      </Card>
      <Card title="Nivel de Servicio" className="min-h-[200px] lg:col-span-3">
        <SlaGauge />
      </Card>
      <Card title="Detalle mensual" className="min-h-[200px] lg:col-span-4">
        <MonthlyTable />
      </Card>
    </div>
  );
}

function FranjaView() {
  return (
    <div className={gridCls}>
      <Card
        title="Entrantes por franja horaria"
        subtitle="Volumen (barras) y % atención (línea)"
        className="min-h-[260px] lg:col-span-8 lg:row-span-2"
      >
        <FranjaChart />
      </Card>
      <Card title="Atención" className="min-h-[200px] lg:col-span-4">
        <DonutAtencion />
      </Card>
      <Card title="Insights" className="min-h-[200px] lg:col-span-4">
        <InsightsPanel />
      </Card>
    </div>
  );
}

function MapaView() {
  return (
    <div className={gridCls}>
      <Card
        title="Mapa de calor · día × hora"
        subtitle="Intensidad = volumen recibido · borde rojo = % atención < 75"
        className="min-h-[300px] lg:col-span-8 lg:row-span-2"
      >
        <Heatmap />
      </Card>
      <Card title="Nivel de Servicio" className="min-h-[200px] lg:col-span-4">
        <SlaGauge />
      </Card>
      <Card title="Insights" className="min-h-[200px] lg:col-span-4">
        <InsightsPanel />
      </Card>
    </div>
  );
}

function TipView() {
  return (
    <div className={gridCls}>
      <Card
        title="Tipificaciones"
        subtitle="Distribución de motivos de contacto"
        className="min-h-[300px] lg:col-span-8 lg:row-span-2"
      >
        <TipsChart />
      </Card>
      <Card title="Atención" className="min-h-[200px] lg:col-span-4">
        <DonutAtencion />
      </Card>
      <Card title="Insights" className="min-h-[200px] lg:col-span-4">
        <InsightsPanel />
      </Card>
    </div>
  );
}

function DetalleView() {
  return (
    <div className={gridCls}>
      <Card title="Detalle mensual" className="min-h-[260px] lg:col-span-7 lg:row-span-2">
        <MonthlyTable />
      </Card>
      <Card title="Detalle por franja" className="min-h-[260px] lg:col-span-5 lg:row-span-2">
        <FranjaTable />
      </Card>
    </div>
  );
}
