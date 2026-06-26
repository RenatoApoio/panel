"use client";

import type { SlotRow } from "@/lib/daily";
import type { DayStats } from "@/lib/dayStats";
import { WEEKDAY_LABEL } from "@/lib/daily";
import { useDaily } from "@/lib/dailyFilters";
import { fInt, fPct, fHMS } from "@/lib/format";

/**
 * Heuristic, data-driven alerts. INTEGRATION POINT: swap for an LLM call that
 * receives this same day summary (real vs baseline vs WFM) and returns the narrative.
 */
function build(series: SlotRow[], stats: DayStats, cutoff: number, isToday: boolean, wd: string): string[] {
  const upto = isToday ? series.slice(0, cutoff + 1) : series;
  const out: string[] = [];

  // overall verdict
  const bad = stats.verdicts.filter((v) => v.status === "bad");
  const warn = stats.verdicts.filter((v) => v.status === "warn");
  if (bad.length === 0 && warn.length === 0)
    out.push(`El día está dentro de la normalidad para un ${wd.toLowerCase()} (todas las métricas en banda).`);
  bad.forEach((v) =>
    out.push(`${v.label} ${v.devPct >= 0 ? "muy por encima" : "muy por debajo"} de lo esperado para un ${wd.toLowerCase()}: ${Math.abs(v.devPct).toFixed(0)}% de desvío.`),
  );

  // worst franja
  const anomalies = upto
    .filter((r) => r.recMed > 0 && (r.rec > r.recP75 || r.rec < r.recP25))
    .map((r) => ({ ...r, dev: ((r.rec - r.recMed) / r.recMed) * 100 }))
    .sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev));
  if (anomalies[0]) {
    const a = anomalies[0];
    out.push(`Franja más atípica: ${a.full} con ${fInt(a.rec)} recibidas (esperado ${fInt(a.recMed)}, ${a.dev >= 0 ? "+" : ""}${a.dev.toFixed(0)}%).`);
  }

  // staffing gap
  const understaffed = upto
    .filter((r) => r.hcProg > 0 && r.hcReal < r.hcProg)
    .map((r) => ({ ...r, gap: r.hcProg - r.hcReal }))
    .sort((a, b) => b.gap - a.gap);
  if (understaffed[0] && understaffed[0].gap >= 1) {
    const u = understaffed[0];
    out.push(`Déficit de dotación vs WFM: ${u.full} con ${u.hcReal}/${u.hcProg} agentes (−${u.gap}). Posible impacto en SLA/abandono.`);
  }

  // projection
  if (isToday && cutoff < 31) {
    const dev = stats.baselineFullRec > 0 ? ((stats.projRec - stats.baselineFullRec) / stats.baselineFullRec) * 100 : 0;
    out.push(`Proyección de cierre: ${fInt(stats.projRec)} recibidas (${dev >= 0 ? "+" : ""}${dev.toFixed(0)}% vs ${fInt(stats.baselineFullRec)} esperado).`);
  }

  out.push(`Resumen: ${fInt(stats.ate)} atendidas, abandono ${fPct(stats.abandPct)}, TMO ${fHMS(stats.tmo)}.`);
  return out;
}

export function DayInsights({
  series,
  stats,
  cutoff,
  isToday,
}: {
  series: SlotRow[];
  stats: DayStats;
  cutoff: number;
  isToday: boolean;
}) {
  const { dateStr } = useDaily();
  const wd = WEEKDAY_LABEL[new Date(`${dateStr}T00:00:00`).getDay()];
  const items = build(series, stats, cutoff, isToday, wd);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-5 items-center gap-1 rounded-full bg-accent/15 px-2 text-[0.6rem] font-bold uppercase tracking-wider text-accent">
          <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 1l1.8 5.2L17 8l-5.2 1.8L10 15l-1.8-5.2L3 8l5.2-1.8L10 1z" />
          </svg>
          IA
        </span>
        <span className="text-[0.66rem] text-muted">Análisis del día vs. mismo día de semanas anteriores</span>
      </div>
      <ul className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {items.map((t, i) => (
          <li key={i} className="flex gap-2 rounded-lg bg-surface-2 px-2.5 py-2 text-[0.78rem] leading-snug text-text">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
