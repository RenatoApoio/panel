"use client";

import { useTorre } from "@/lib/torreFilters";
import { supervisores, campanas, agentesCatalogo, todayStr } from "@/lib/torre";
import { Select } from "../ui/Select";

const fmtTime = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

const ESTADOS = [
  "Disponible", "Conectado", "En Línea No ACD", "Break", "Toilette",
  "Asesoramiento", "Pausa", "Fuera de Fila", "Desconectado", "Sin Login",
];
const SEVERIDADES = ["Crítico", "Alto", "Medio", "Bajo"];

export function TorreControls() {
  const t = useTorre();

  const supOpts = [{ value: "ALL", label: "Todos los supervisores" }, ...supervisores().map((s) => ({ value: s, label: s }))];
  const campOpts = [{ value: "ALL", label: "Todas las campañas" }, ...campanas().map((c) => ({ value: c, label: c }))];
  const agtOpts = [{ value: "ALL", label: "Todos los agentes" }, ...agentesCatalogo().map((a) => ({ value: a.id, label: a.label }))];
  const statusOpts = [{ value: "ALL", label: "Todos los estados" }, ...ESTADOS.map((e) => ({ value: e, label: e }))];
  const sevOpts = [{ value: "ALL", label: "Todas las severidades" }, ...SEVERIDADES.map((s) => ({ value: s, label: s }))];

  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
      <label className="flex flex-col gap-1">
        <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">Fecha</span>
        <input
          type="date"
          value={t.dateStr}
          max={todayStr}
          onChange={(e) => e.target.value && t.setDate(e.target.value)}
          className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm font-medium text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
      </label>

      <div className="min-w-[170px]"><Select label="Supervisor" value={t.supervisor} options={supOpts} onChange={t.setSupervisor} /></div>
      <div className="min-w-[160px]"><Select label="Campaña" value={t.campana} options={campOpts} onChange={t.setCampana} /></div>
      <div className="min-w-[160px]"><Select label="Agente" value={t.agente} options={agtOpts} onChange={t.setAgente} /></div>
      <div className="min-w-[150px]"><Select label="Estado" value={t.status} options={statusOpts} onChange={t.setStatus} /></div>
      <div className="min-w-[160px]"><Select label="Severidad" value={t.severidad} options={sevOpts} onChange={(v) => t.setSeveridad(v as typeof t.severidad)} /></div>

      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2">
        <input
          type="checkbox"
          checked={t.soloAlertas}
          onChange={(e) => t.setSoloAlertas(e.target.checked)}
          className="h-4 w-4 accent-[rgb(var(--c-primary))]"
        />
        <span className="text-[0.74rem] font-semibold text-text">Solo alertas</span>
      </label>

      <div className="ml-auto flex items-center gap-2">
        {t.isToday && (
          <span className="flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-wider text-success">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            En vivo · 2 min
          </span>
        )}
        <span className="text-[0.68rem] text-muted">Actualizado {fmtTime(t.lastUpdated)}</span>
        <button
          onClick={t.refresh}
          title="Actualizar"
          className="rounded-lg border border-border bg-surface-2 p-1.5 text-muted transition hover:text-text"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M15.5 5.5A6.5 6.5 0 1 0 17 10" strokeLinecap="round" />
            <path d="M16.5 3v3h-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
