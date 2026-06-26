"use client";

import type { SlotRow } from "@/lib/daily";
import { fInt } from "@/lib/format";

export function DeviationList({
  series,
  cutoff,
  isToday,
}: {
  series: SlotRow[];
  cutoff: number;
  isToday: boolean;
}) {
  const upto = isToday ? series.slice(0, cutoff + 1) : series;
  const anomalies = upto
    .filter((r) => r.recMed > 0 && (r.rec > r.recP75 || r.rec < r.recP25))
    .map((r) => {
      const dir = r.rec > r.recP75 ? "high" : "low";
      const devPct = r.recMed > 0 ? ((r.rec - r.recMed) / r.recMed) * 100 : 0;
      return { ...r, dir, devPct };
    })
    .sort((a, b) => Math.abs(b.devPct) - Math.abs(a.devPct))
    .slice(0, 9);

  return (
    <div className="flex h-full flex-col">
      {anomalies.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
          <span className="text-2xl">✓</span>
          <span className="text-sm font-medium text-success">Todo dentro de la banda normal</span>
          <span className="text-[0.7rem] text-muted">Ninguna franja fuera de P25–P75</span>
        </div>
      ) : (
        <ul className="thin-scroll min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {anomalies.map((a) => {
            const high = a.dir === "high";
            return (
              <li
                key={a.i}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[0.76rem]"
              >
                <span className="tnum font-medium text-text">{a.full}</span>
                <span className="tnum text-muted">
                  {fInt(a.rec)} <span className="opacity-60">(esp. {fInt(a.recMed)})</span>
                </span>
                <span className={`tnum flex items-center gap-1 font-bold ${high ? "text-danger" : "text-warning"}`}>
                  {high ? "▲" : "▼"} {Math.abs(a.devPct).toFixed(0)}%
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
