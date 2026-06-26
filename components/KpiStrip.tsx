"use client";

import { useFilters } from "@/lib/filters";
import { getKpis, getKpisPrev } from "@/lib/data";
import { atencionPct, slaPct, abandonoPct, type Kpis } from "@/lib/types";
import { fInt, fPct, fHMS } from "@/lib/format";

type Dir = "up-good" | "down-good" | "neutral";

interface Metric {
  key: string;
  label: string;
  value: (k: Kpis) => number;
  fmt: (n: number) => string;
  dir: Dir;
  accent?: boolean;
}

const METRICS: Metric[] = [
  { key: "rec", label: "Recibidas", value: (k) => k.recibidas, fmt: fInt, dir: "neutral", accent: true },
  { key: "ate", label: "Atendidas", value: (k) => k.atendidas, fmt: fInt, dir: "up-good" },
  { key: "aba", label: "Abandonadas", value: (k) => k.abandonadas, fmt: fInt, dir: "down-good" },
  { key: "atp", label: "% Atención", value: atencionPct, fmt: fPct, dir: "up-good" },
  { key: "sla", label: "% SLA 150", value: slaPct, fmt: fPct, dir: "up-good" },
  { key: "tme", label: "TME", value: (k) => k.tmeSec, fmt: fHMS, dir: "down-good" },
  { key: "tmo", label: "TMO", value: (k) => k.tmoSec, fmt: fHMS, dir: "down-good" },
];

function delta(cur: number, prev: number, dir: Dir) {
  if (prev === 0 || dir === "neutral")
    return { pct: 0, tone: "muted" as const, show: dir !== "neutral" };
  const change = ((cur - prev) / prev) * 100;
  const improved = dir === "up-good" ? change >= 0 : change <= 0;
  return {
    pct: change,
    tone: improved ? ("success" as const) : ("danger" as const),
    show: true,
  };
}

function Arrow({ up }: { up: boolean }) {
  return (
    <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
      <path
        d={up ? "M6 9.5V2.5M3 5.5L6 2.5 9 5.5" : "M6 2.5V9.5M3 6.5L6 9.5 9 6.5"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KpiStrip() {
  const { filters } = useFilters();
  const cur = getKpis(filters);
  const prev = getKpisPrev(filters);

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
      {METRICS.map((m) => {
        const v = m.value(cur);
        const d = delta(v, m.value(prev), m.dir);
        const toneClass =
          d.tone === "success"
            ? "text-success"
            : d.tone === "danger"
              ? "text-danger"
              : "text-muted";
        return (
          <div
            key={m.key}
            className={`animate-rise flex flex-col justify-between rounded-xl border bg-surface px-3.5 py-2.5 shadow-card ${
              m.accent ? "border-primary/40" : "border-border"
            }`}
          >
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.13em] text-muted">
              {m.label}
            </span>
            <span className="tnum mt-1 font-display text-[1.45rem] font-bold leading-none text-text">
              {m.fmt(v)}
            </span>
            {d.show && (
              <span className={`tnum mt-1.5 flex items-center gap-1 text-[0.68rem] font-semibold ${toneClass}`}>
                <Arrow up={d.pct >= 0} />
                {Math.abs(d.pct).toFixed(1)}%
                <span className="font-normal text-muted">vs ant.</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
