// Thin daily/intraday selectors backed by the client SNAPSHOT (filled from
// BigQuery by DailyProvider). No mock data.

import { SNAP } from "./snapshot";
import type { AgentDayRow, Agent, Filters, SlotRow } from "./types";

export type { SlotRow, AgentDayRow } from "./types";

export const WEEKDAY_LABEL = [
  "Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado",
];

export const todayStr = (() => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
})();

export function agentsForFilters(_f: Filters): Agent[] {
  return SNAP.meta?.agents ?? [];
}

// these ignore args — the provider already fetched for the active selection
export const getDaySeries = (
  _date?: string,
  _f?: Filters,
  _agentId?: string,
  _weeks?: number,
): SlotRow[] => SNAP.day?.series ?? [];

export const getAgentRanking = (
  _date?: string,
  _f?: Filters,
  _weeks?: number,
  _upToSlot?: number,
): AgentDayRow[] => SNAP.day?.agents ?? [];

/** index of the current 30-min slot (00:00 = 0). -1 only if before 00:00 (never). */
export function currentSlotIndex(now: Date): number {
  return Math.floor((now.getHours() * 60 + now.getMinutes()) / 30);
}
