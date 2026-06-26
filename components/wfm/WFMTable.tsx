"use client";

import type { SlotRow } from "@/lib/daily";
import { fInt, fPct } from "@/lib/format";

export function WFMTable({ series }: { series: SlotRow[] }) {
  const rows = series.filter((r) => r.forecast > 0 || r.rec > 0);
  const tFore = rows.reduce((s, r) => s + r.forecast, 0);
  const tReal = rows.reduce((s, r) => s + r.rec, 0);
  const tProg = rows.reduce((s, r) => s + r.hcProg, 0);
  const tLog = rows.reduce((s, r) => s + r.hcReal, 0);
  const cols = "grid-cols-[1.3fr_repeat(6,1fr)]";

  return (
    <div className="flex h-full flex-col text-[0.76rem]">
      <div className={`grid ${cols} gap-1 border-b border-border pb-1.5 text-[0.58rem] font-semibold uppercase tracking-wider text-muted`}>
        <span>Tramo</span>
        <span className="text-right">Forecast</span>
        <span className="text-right">Real</span>
        <span className="text-right">Δ%</span>
        <span className="text-right">HC Prog</span>
        <span className="text-right">HC Log</span>
        <span className="text-right">Cobertura</span>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        {rows.map((r) => {
          const dev = r.forecast > 0 ? ((r.rec - r.forecast) / r.forecast) * 100 : 0;
          const cob = r.hcProg > 0 ? (r.hcReal / r.hcProg) * 100 : 0;
          return (
            <div key={r.i} className={`tnum grid ${cols} gap-1 border-b border-border/50 py-1 text-text transition hover:bg-surface-2`}>
              <span className="font-medium text-muted">{r.full}</span>
              <span className="text-right">{fInt(r.forecast)}</span>
              <span className="text-right">{fInt(r.rec)}</span>
              <span className={`text-right font-semibold ${Math.abs(dev) >= 25 ? "text-danger" : Math.abs(dev) >= 10 ? "text-warning" : "text-muted"}`}>
                {dev >= 0 ? "+" : ""}{dev.toFixed(0)}%
              </span>
              <span className="text-right">{r.hcProg}</span>
              <span className={`text-right ${r.hcReal < r.hcProg ? "text-danger" : "text-text"}`}>{r.hcReal}</span>
              <span className={`text-right ${cob < 90 ? "text-danger" : cob > 110 ? "text-warning" : "text-success"}`}>{fPct(cob)}</span>
            </div>
          );
        })}
      </div>
      <div className={`tnum grid ${cols} gap-1 border-t-2 border-primary/50 pt-1.5 font-bold text-text`}>
        <span>Total / Prom.</span>
        <span className="text-right">{fInt(tFore)}</span>
        <span className="text-right">{fInt(tReal)}</span>
        <span className={`text-right ${tFore > 0 && Math.abs((tReal - tFore) / tFore) * 100 >= 10 ? "text-warning" : "text-muted"}`}>
          {tFore > 0 ? `${tReal - tFore >= 0 ? "+" : ""}${(((tReal - tFore) / tFore) * 100).toFixed(0)}%` : "—"}
        </span>
        <span className="text-right">{rows.length ? Math.round(tProg / rows.length) : 0}</span>
        <span className="text-right">{rows.length ? Math.round(tLog / rows.length) : 0}</span>
        <span className="text-right">{fPct(tProg > 0 ? (tLog / tProg) * 100 : 0)}</span>
      </div>
    </div>
  );
}
