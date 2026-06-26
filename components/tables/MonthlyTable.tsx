"use client";

import { useFilters } from "@/lib/filters";
import { getMonthly } from "@/lib/data";
import { atencionPct, slaPct, type MonthlyRow } from "@/lib/types";
import { fInt, fPct, fHMS } from "@/lib/format";

function totals(rows: MonthlyRow[]) {
  const acc = rows.reduce(
    (a, r) => ({
      recibidas: a.recibidas + r.recibidas,
      atendidas: a.atendidas + r.atendidas,
      abandonadas: a.abandonadas + r.abandonadas,
      sla150: a.sla150 + r.sla150,
      tmeW: a.tmeW + r.tmeSec * r.atendidas,
      tmoW: a.tmoW + r.tmoSec * r.atendidas,
      convW: a.convW + r.conversionPct * r.recibidas,
    }),
    { recibidas: 0, atendidas: 0, abandonadas: 0, sla150: 0, tmeW: 0, tmoW: 0, convW: 0 },
  );
  return acc;
}

export function MonthlyTable() {
  const { filters } = useFilters();
  const rows = getMonthly(filters);
  const t = totals(rows);
  const cols = "grid-cols-[1.3fr_repeat(8,1fr)]";

  return (
    <div className="flex h-full flex-col text-[0.78rem]">
      <div
        className={`grid ${cols} gap-1 border-b border-border pb-1.5 text-[0.62rem] font-semibold uppercase tracking-wider text-muted`}
      >
        <span>Mes</span>
        <span className="text-right">Recibidas</span>
        <span className="text-right">Atendidas</span>
        <span className="text-right">Conv.</span>
        <span className="text-right">Aband.</span>
        <span className="text-right">% Aten.</span>
        <span className="text-right">% SLA</span>
        <span className="text-right">TME</span>
        <span className="text-right">TMO</span>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        {rows.map((r) => (
          <div
            key={r.month}
            className={`tnum grid ${cols} gap-1 border-b border-border/50 py-1.5 text-text transition hover:bg-surface-2`}
          >
            <span className="font-medium capitalize text-muted">{r.monthLabel}</span>
            <span className="text-right">{fInt(r.recibidas)}</span>
            <span className="text-right">{fInt(r.atendidas)}</span>
            <span className="text-right">{fPct(r.conversionPct)}</span>
            <span className="text-right">{fInt(r.abandonadas)}</span>
            <span className="text-right">{fPct(atencionPct(r))}</span>
            <span className="text-right">{fPct(slaPct(r))}</span>
            <span className="text-right">{fHMS(r.tmeSec)}</span>
            <span className="text-right">{fHMS(r.tmoSec)}</span>
          </div>
        ))}
      </div>
      <div
        className={`tnum grid ${cols} gap-1 border-t-2 border-primary/50 pt-1.5 font-bold text-text`}
      >
        <span>Total</span>
        <span className="text-right">{fInt(t.recibidas)}</span>
        <span className="text-right">{fInt(t.atendidas)}</span>
        <span className="text-right">{fPct(t.recibidas ? t.convW / t.recibidas : 0)}</span>
        <span className="text-right">{fInt(t.abandonadas)}</span>
        <span className="text-right">{fPct(t.recibidas ? (t.atendidas / t.recibidas) * 100 : 0)}</span>
        <span className="text-right">{fPct(t.atendidas ? (t.sla150 / t.atendidas) * 100 : 0)}</span>
        <span className="text-right">{fHMS(t.atendidas ? t.tmeW / t.atendidas : 0)}</span>
        <span className="text-right">{fHMS(t.atendidas ? t.tmoW / t.atendidas : 0)}</span>
      </div>
    </div>
  );
}
