// Thin selectors backed by the client SNAPSHOT (filled from BigQuery by the
// providers). No mock data — everything comes from py_dev_gold via /panel/api.

import { SNAP } from "./snapshot";
import {
  EMPTY_KPIS,
  type Campaign,
  type FranjaRow,
  type HeatCell,
  type Kpis,
  type MonthRef,
  type MonthlyRow,
  type Service,
  type TipRow,
} from "./types";

const MONTH_LABELS = [
  "", "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

// ---- filter options (from meta) ----

export function getServices(): Service[] {
  return (SNAP.meta?.servicios ?? []).map((s) => ({ id: s, label: s }));
}

export function getYears(): number[] {
  return SNAP.meta?.years ?? [new Date().getFullYear()];
}

export function availableMonths(year: number): MonthRef[] {
  const ms = SNAP.meta?.monthsByYear?.[String(year)] ?? [];
  return ms.map((n) => ({ n, label: MONTH_LABELS[n] ?? String(n) }));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Opciones year-month para el multi-select de Meses: value "YYYY-MM", label "Junio 2026". */
export function getMonthOptions(): { value: string; label: string }[] {
  const by = SNAP.meta?.monthsByYear ?? {};
  const out: { value: string; label: string }[] = [];
  for (const year of Object.keys(by).sort()) {
    for (const n of [...by[year]].sort((a, b) => a - b)) {
      out.push({ value: `${year}-${String(n).padStart(2, "0")}`, label: `${cap(MONTH_LABELS[n] ?? String(n))} ${year}` });
    }
  }
  // más recientes primero
  return out.reverse();
}

export interface DateTreeNode {
  key: string; // "YYYY"
  label: string;
  months: { key: string; label: string; days: { key: string; label: string }[] }[];
}

/** Árbol Año → Mes → Día (solo con datos) para el filtro de fechas. */
export function getDateTree(): DateTreeNode[] {
  const by = SNAP.meta?.monthsByYear ?? {};
  const daysBy = SNAP.meta?.daysByMonth ?? {};
  return Object.keys(by)
    .sort((a, b) => Number(b) - Number(a)) // años: más reciente primero
    .map((year) => ({
      key: year,
      label: year,
      months: [...by[year]]
        .sort((a, b) => a - b)
        .map((n) => {
          const mk = `${year}-${String(n).padStart(2, "0")}`;
          return {
            key: mk,
            label: cap(MONTH_LABELS[n] ?? String(n)),
            days: [...(daysBy[mk] ?? [])]
              .sort((a, b) => a - b)
              .map((d) => ({ key: `${mk}-${String(d).padStart(2, "0")}`, label: String(d) })),
          };
        }),
    }));
}

// serviceId aquí transporta el CLIENTE; filtra las campañas por ese cliente.
export function campaignsForService(serviceId: string): Campaign[] {
  const all: Campaign[] = [{ id: "ALL", label: "Todas", serviceId: "ALL" }];
  const map = SNAP.meta?.campaignClient ?? {};
  for (const c of SNAP.meta?.campanas ?? []) {
    if (serviceId !== "ALL" && map[c] && map[c] !== serviceId) continue;
    all.push({ id: c, label: c, serviceId: map[c] ?? "ALL" });
  }
  return all;
}

// ---- aggregates (read SNAP.agg) ----

export const getKpis = (_f?: unknown): Kpis => SNAP.agg?.kpis ?? { ...EMPTY_KPIS };
export const getKpisPrev = (_f?: unknown): Kpis => SNAP.agg?.kpisPrev ?? { ...EMPTY_KPIS };
export const getMonthly = (_f?: unknown): MonthlyRow[] => SNAP.agg?.monthly ?? [];
export const getFranjas = (_f?: unknown): FranjaRow[] => SNAP.agg?.franjas ?? [];
export const getHeat = (_f?: unknown): HeatCell[] => SNAP.agg?.heat ?? [];
export const getTips = (_f?: unknown): TipRow[] => SNAP.agg?.tips ?? [];

/** true when aggregates are loaded but the selection has no calls */
export const aggIsEmpty = (): boolean =>
  !!SNAP.agg && (SNAP.agg.kpis?.recibidas ?? 0) === 0;
