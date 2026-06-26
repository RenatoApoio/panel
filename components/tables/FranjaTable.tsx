"use client";

import { useFilters } from "@/lib/filters";
import { getFranjas } from "@/lib/data";
import { atencionPct, slaPct } from "@/lib/types";
import { fInt, fPct, fHMS } from "@/lib/format";

export function FranjaTable() {
  const { filters } = useFilters();
  const rows = getFranjas(filters).filter((r) => r.recibidas > 0);
  const cols = "grid-cols-[1.4fr_repeat(7,1fr)]";

  return (
    <div className="flex h-full flex-col text-[0.76rem]">
      <div
        className={`grid ${cols} gap-1 border-b border-border pb-1.5 text-[0.6rem] font-semibold uppercase tracking-wider text-muted`}
      >
        <span>Tramo</span>
        <span className="text-right">Recibidas</span>
        <span className="text-right">Atendidas</span>
        <span className="text-right">Aband.</span>
        <span className="text-right">% Aten.</span>
        <span className="text-right">% SLA</span>
        <span className="text-right">TME</span>
        <span className="text-right">TMO</span>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        {rows.map((r) => {
          const at = atencionPct(r);
          return (
            <div
              key={r.tramo}
              className={`tnum grid ${cols} gap-1 border-b border-border/50 py-1 text-text transition hover:bg-surface-2`}
            >
              <span className="font-medium text-muted">{r.tramo}</span>
              <span className="text-right">{fInt(r.recibidas)}</span>
              <span className="text-right">{fInt(r.atendidas)}</span>
              <span className="text-right">{fInt(r.abandonadas)}</span>
              <span className={`text-right ${at < 75 ? "text-danger" : ""}`}>{fPct(at)}</span>
              <span className="text-right">{fPct(slaPct(r))}</span>
              <span className="text-right">{fHMS(r.tmeSec)}</span>
              <span className="text-right">{fHMS(r.tmoSec)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
