// Derived day statistics from an intraday SlotRow[] series.
// Compares "so far today" against the historical baseline (same weekday) and projects close-of-day.

import type { SlotRow } from "./daily";

export type Status = "ok" | "warn" | "bad";
export type Dir = "up-good" | "down-good" | "neutral";

export interface Verdict {
  key: string;
  label: string;
  actual: number;
  baseline: number;
  devPct: number;
  status: Status;
  dir: Dir;
  fmt: "int" | "pct" | "sec";
}

export interface DayStats {
  cutoff: number; // last slot index considered actual
  // sums "so far"
  rec: number;
  ate: number;
  aband: number;
  recBase: number;
  ateBase: number;
  abandBase: number;
  slaPct: number;
  slaBase: number;
  abandPct: number;
  abandPctBase: number;
  tmo: number;
  tmoBase: number;
  verdicts: Verdict[];
  // pace (cumulative) for chart
  pace: { label: string; actual: number | null; baseline: number }[];
  // projection (close of day)
  projRec: number;
  projAte: number;
  projAband: number;
  projSlaPct: number;
  baselineFullRec: number; // full-day baseline total
}

function statusFromDev(devPct: number, dir: Dir): Status {
  const a = Math.abs(devPct);
  // is the deviation in the "bad" direction?
  const bad =
    dir === "up-good" ? devPct < 0 : dir === "down-good" ? devPct > 0 : false;
  if (a < 10) return "ok";
  if (a < 25) return bad ? "warn" : dir === "neutral" ? "warn" : "ok";
  return bad ? "bad" : dir === "neutral" ? "warn" : "ok";
}

export function computeDayStats(
  series: SlotRow[],
  nowIndex: number,
  isToday: boolean,
): DayStats {
  const last = Math.max(0, series.length - 1);
  const cutoff = isToday ? Math.max(0, Math.min(last, nowIndex)) : last;
  const upto = series.slice(0, cutoff + 1);

  const sum = (f: (r: SlotRow) => number, arr: SlotRow[] = upto) =>
    arr.reduce((s, r) => s + f(r), 0);

  const rec = sum((r) => r.rec);
  const ate = sum((r) => r.ate);
  const aband = sum((r) => r.aband);
  const recBase = sum((r) => r.recMed);
  const ateBase = sum((r) => r.ateMed);
  const abandBase = sum((r) => r.abandMed);

  const slaW = sum((r) => r.slaPct * r.ate);
  const slaPct = ate > 0 ? slaW / ate : 0;
  const slaBaseW = sum((r) => r.slaMed * r.ateMed);
  const slaBase = ateBase > 0 ? slaBaseW / ateBase : 0;

  const abandPct = rec > 0 ? (aband / rec) * 100 : 0;
  const abandPctBase = recBase > 0 ? (abandBase / recBase) * 100 : 0;

  const tmoW = sum((r) => r.tmoSec * r.ate);
  const tmo = ate > 0 ? tmoW / ate : 0;
  const tmoBaseW = sum((r) => r.tmoMed * r.ateMed);
  const tmoBase = ateBase > 0 ? tmoBaseW / ateBase : 0;

  const dev = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : 0);

  const vbase: Omit<Verdict, "devPct" | "status">[] = [
    { key: "rec", label: "Recibidas", actual: rec, baseline: recBase, dir: "neutral", fmt: "int" },
    { key: "ate", label: "Atendidas", actual: ate, baseline: ateBase, dir: "up-good", fmt: "int" },
    { key: "aband", label: "% Abandono", actual: abandPct, baseline: abandPctBase, dir: "down-good", fmt: "pct" },
    { key: "sla", label: "% SLA 150", actual: slaPct, baseline: slaBase, dir: "up-good", fmt: "pct" },
    { key: "tmo", label: "TMO", actual: tmo, baseline: tmoBase, dir: "down-good", fmt: "sec" },
  ];
  const verdicts: Verdict[] = vbase.map((v) => {
    const devPct = dev(v.actual, v.baseline);
    return { ...v, devPct, status: statusFromDev(devPct, v.dir) };
  });

  // cumulative pace
  let ca = 0;
  let cb = 0;
  const pace = series.map((r, i) => {
    cb += r.recMed;
    const isFuture = isToday && i > cutoff;
    if (!isFuture) ca += r.rec;
    return { label: r.label, actual: isFuture ? null : ca, baseline: cb };
  });

  // projection: scale remaining baseline by current pace ratio
  const remaining = series.slice(cutoff + 1);
  const remBaseRec = remaining.reduce((s, r) => s + r.recMed, 0);
  const paceRatio = recBase > 0 ? rec / recBase : 1;
  const isMidDay = isToday && cutoff < 31;
  const projRec = isMidDay ? Math.round(rec + remBaseRec * paceRatio) : rec;
  const atRate = rec > 0 ? ate / rec : 0;
  const projAte = Math.round(projRec * atRate);
  const projAband = projRec - projAte;
  const projSlaPct = slaPct;
  const baselineFullRec = series.reduce((s, r) => s + r.recMed, 0);

  return {
    cutoff,
    rec, ate, aband, recBase, ateBase, abandBase,
    slaPct, slaBase, abandPct, abandPctBase, tmo, tmoBase,
    verdicts, pace,
    projRec, projAte, projAband, projSlaPct, baselineFullRec,
  };
}
