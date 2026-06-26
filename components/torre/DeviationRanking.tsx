"use client";

import type { AgentOps } from "@/lib/torre";
import { fMin, SEV_TONE } from "./severity";
import type { DrillRequest } from "./DrillContent";

/**
 * Ranking de los mayores desvíos operacionales (barras horizontales).
 * Clic en una fila abre el detalle del agente.
 */
export function DeviationRanking({
  ranking,
  onDrill,
}: {
  ranking: AgentOps[];
  onDrill: (req: DrillRequest) => void;
}) {
  if (ranking.length === 0)
    return (
      <p className="grid h-full place-items-center text-sm text-muted">
        Sin desvíos relevantes. 👌
      </p>
    );

  const max = Math.max(...ranking.map((a) => a.score), 1);

  return (
    <div className="thin-scroll flex h-full flex-col gap-1 overflow-y-auto">
      {ranking.map((a) => {
        const t = SEV_TONE[a.severidad];
        const w = Math.max(6, (a.score / max) * 100);
        return (
          <button
            key={a.agente}
            onClick={() =>
              onDrill({
                kind: "agent",
                param: a.agente,
                title: a.nombre,
                subtitle: `Origen de estados · ${a.agente}`,
              })
            }
            className="group flex items-center gap-2 rounded-lg px-1.5 py-1 text-left transition hover:bg-surface-2"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${t.dot}`} />
            <span className="w-28 shrink-0 truncate text-[0.74rem] font-medium text-text">
              {a.nombre}
            </span>
            <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
              <span
                className={`absolute inset-y-0 left-0 rounded-full ${t.dot}`}
                style={{ width: `${w}%`, opacity: 0.85 }}
              />
            </span>
            <span className="w-24 shrink-0 truncate text-right text-[0.66rem] text-muted">
              {a.alerta}
            </span>
            <span className={`tnum w-14 shrink-0 text-right text-[0.7rem] font-semibold ${t.text}`}>
              {fMin(a.score)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
