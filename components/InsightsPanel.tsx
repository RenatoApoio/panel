"use client";

import { useFilters } from "@/lib/filters";
import { getMonthly, getFranjas, getKpis, getKpisPrev } from "@/lib/data";
import { atencionPct, slaPct } from "@/lib/types";
import { fInt, fPct, fHMS } from "@/lib/format";

/**
 * Heuristic insight engine (placeholder for an LLM call).
 *
 * INTEGRATION POINT: replace `buildInsights` with a server action that sends a
 * compact summary of the current selection to Gemini (Vertex AI) or the Claude
 * API and renders the model's narrative. The UI below stays identical.
 */
function buildInsights(filters: ReturnType<typeof useFilters>["filters"]): string[] {
  const k = getKpis(filters);
  const prev = getKpisPrev(filters);
  const months = getMonthly(filters);
  const franjas = getFranjas(filters);
  const out: string[] = [];

  const at = atencionPct(k);
  const sla = slaPct(k);

  // SLA vs goal
  if (sla < 80)
    out.push(
      `El % SLA 150 está en ${fPct(sla)}, ${(80 - sla).toFixed(1)} pts por debajo de la meta (80%). Priorizar refuerzo en franjas de pico.`,
    );
  else out.push(`El % SLA 150 (${fPct(sla)}) cumple la meta de 80%.`);

  // trend vs previous period
  const atPrev = atencionPct(prev);
  if (prev.recibidas > 0) {
    const diff = at - atPrev;
    out.push(
      `% Atención ${diff >= 0 ? "subió" : "bajó"} ${Math.abs(diff).toFixed(1)} pts frente al período anterior (${fPct(atPrev)} → ${fPct(at)}).`,
    );
  }

  // worst month
  if (months.length > 1) {
    const worst = [...months].sort((a, b) => atencionPct(a) - atencionPct(b))[0];
    out.push(
      `${worst.monthLabel.charAt(0).toUpperCase() + worst.monthLabel.slice(1)} fue el mes más crítico: ${fPct(atencionPct(worst))} de atención y ${fInt(worst.abandonadas)} abandonadas.`,
    );
  }

  // peak franja
  const peak = [...franjas].sort((a, b) => b.recibidas - a.recibidas)[0];
  if (peak)
    out.push(
      `La franja de mayor demanda es ${peak.tramo} (${fInt(peak.recibidas)} llamadas), con TME de ${fHMS(peak.tmeSec)}.`,
    );

  // abandonment
  const abPct = k.recibidas ? (k.abandonadas / k.recibidas) * 100 : 0;
  out.push(
    `Tasa de abandono global: ${fPct(abPct)} (${fInt(k.abandonadas)} llamadas). TMO medio ${fHMS(k.tmoSec)}.`,
  );

  return out;
}

export function InsightsPanel() {
  const { filters } = useFilters();
  const insights = buildInsights(filters);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-5 items-center gap-1 rounded-full bg-accent/15 px-2 text-[0.6rem] font-bold uppercase tracking-wider text-accent">
          <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 1l1.8 5.2L17 8l-5.2 1.8L10 15l-1.8-5.2L3 8l5.2-1.8L10 1z" />
          </svg>
          IA
        </span>
        <span className="text-[0.66rem] text-muted">
          Análisis automático de la selección
        </span>
      </div>
      <ul className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {insights.map((t, i) => (
          <li
            key={i}
            className="animate-rise flex gap-2 rounded-lg bg-surface-2 px-2.5 py-2 text-[0.78rem] leading-snug text-text"
          >
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
