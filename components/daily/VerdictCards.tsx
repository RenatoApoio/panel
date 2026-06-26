"use client";

import type { Verdict } from "@/lib/dayStats";
import { fInt, fPct, fHMS } from "@/lib/format";

const fmtVal = (v: Verdict) =>
  v.fmt === "int" ? fInt(v.actual) : v.fmt === "pct" ? fPct(v.actual) : fHMS(v.actual);
const fmtBase = (v: Verdict) =>
  v.fmt === "int" ? fInt(v.baseline) : v.fmt === "pct" ? fPct(v.baseline) : fHMS(v.baseline);

const TONE = {
  ok: { dot: "bg-success", text: "text-success", ring: "border-success/40", label: "Normal" },
  warn: { dot: "bg-warning", text: "text-warning", ring: "border-warning/45", label: "Atención" },
  bad: { dot: "bg-danger", text: "text-danger", ring: "border-danger/50", label: "Fuera" },
} as const;

export function VerdictCards({ verdicts }: { verdicts: Verdict[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {verdicts.map((v) => {
        const t = TONE[v.status];
        const arrow = v.devPct >= 0 ? "▲" : "▼";
        return (
          <div
            key={v.key}
            className={`animate-rise flex flex-col gap-1 rounded-xl border bg-surface px-3.5 py-2.5 shadow-card ${t.ring}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted">
                {v.label}
              </span>
              <span className={`flex items-center gap-1 text-[0.6rem] font-bold uppercase ${t.text}`}>
                <span className={`h-2 w-2 rounded-full ${t.dot}`} />
                {t.label}
              </span>
            </div>
            <span className="tnum font-display text-[1.35rem] font-bold leading-none text-text">
              {fmtVal(v)}
            </span>
            <div className="tnum flex items-center justify-between text-[0.66rem]">
              <span className="text-muted">esp. {fmtBase(v)}</span>
              <span className={`font-semibold ${t.text}`}>
                {arrow} {Math.abs(v.devPct).toFixed(0)}%
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
