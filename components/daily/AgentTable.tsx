"use client";

import { useFilters } from "@/lib/filters";
import { useDaily } from "@/lib/dailyFilters";
import { getAgentRanking } from "@/lib/daily";
import { fInt, fPct, fHMS } from "@/lib/format";

const STATUS = {
  ok: "bg-success",
  low: "bg-danger",
  high: "bg-warning",
} as const;

export function AgentTable({ cutoff }: { cutoff: number }) {
  const { filters } = useFilters();
  const { dateStr, weeks, agentId, setAgent } = useDaily();
  const rows = getAgentRanking(dateStr, filters, weeks, cutoff);
  const cols = "grid-cols-[1.6fr_repeat(5,1fr)]";

  return (
    <div className="flex h-full flex-col text-[0.76rem]">
      <div className={`grid ${cols} gap-1 border-b border-border pb-1.5 text-[0.58rem] font-semibold uppercase tracking-wider text-muted`}>
        <span>Analista</span>
        <span className="text-right">Atend.</span>
        <span className="text-right">vs esp.</span>
        <span className="text-right">TMO</span>
        <span className="text-right">Aderencia</span>
        <span className="text-right">Ocup.</span>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        {rows.map((a) => {
          const sel = agentId === a.id;
          return (
            <button
              key={a.id}
              onClick={() => setAgent(sel ? "ALL" : a.id)}
              className={`grid ${cols} w-full items-center gap-1 border-b border-border/50 py-1.5 text-left transition hover:bg-surface-2 ${sel ? "bg-surface-2" : ""}`}
            >
              <span className="flex items-center gap-1.5 truncate font-medium text-text">
                <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS[a.status]}`} />
                {a.name}
              </span>
              <span className="tnum text-right text-text">{fInt(a.ateHoje)}</span>
              <span className={`tnum text-right font-semibold ${a.devPct >= 0 ? "text-success" : "text-danger"}`}>
                {a.devPct >= 0 ? "▲" : "▼"}{Math.abs(a.devPct).toFixed(0)}%
              </span>
              <span className="tnum text-right text-muted">{fHMS(a.tmoHoje)}</span>
              <span className="tnum text-right text-text">{fPct(a.aderencia)}</span>
              <span className="tnum text-right text-muted">{fPct(a.ocupacion)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 shrink-0 text-[0.62rem] text-muted">Clic en un analista para filtrar el panel · vs esp. = atendidas vs su mediana del mismo día</p>
    </div>
  );
}
