// Domain model for the contact-center analytics (mirrors a future BigQuery "Gold" layer).

export interface Service {
  id: string;
  label: string;
}

export interface Campaign {
  id: string;
  label: string;
  serviceId: string | "ALL";
}

export interface MonthRef {
  n: number; // 1..12
  label: string; // "enero"
}

/** A fully-aggregated block of KPIs for a given filter selection. */
export interface Kpis {
  recibidas: number;
  atendidas: number;
  abandonadas: number;
  sla150: number; // calls answered within 150s
  tmeSec: number; // tiempo medio de espera (avg, weighted)
  tmoSec: number; // tiempo medio de operación (avg, weighted)
  tmhSec: number; // tiempo medio de habla
  conversionPct: number; // business conversion (e.g. resolved/converted)
}

export interface MonthlyRow extends Kpis {
  year: number;
  month: number;
  monthLabel: string;
}

export interface FranjaRow extends Kpis {
  tramo: string; // "09:30 - 10:00"
}

export interface HeatCell {
  weekday: number; // 0..6 (Lun..Dom)
  hour: number; // 6..21
  recibidas: number;
  atencionPct: number;
}

export interface TipRow {
  id: string;
  label: string;
  count: number;
}

export interface Filters {
  // selección de fecha en árbol: cada token es "YYYY" (año), "YYYY-MM" (mes) o
  // "YYYY-MM-DD" (día). [] significa "todo". El filtro es la UNIÓN (OR) de los tokens.
  periods: string[];
  serviceId: string; // CLIENTE: "ALL" o un client_code (single-select)
  campaignIds: string[]; // [] significa "todas las campañas"
}

// ---- daily / intraday (Seguimiento) ----

export interface SlotRow {
  i: number;
  label: string; // start "HH:MM"
  full: string; // "HH:MM - HH:MM"
  rec: number;
  ate: number;
  aband: number;
  slaPct: number;
  tmeSec: number;
  tmoSec: number;
  recMed: number;
  recP25: number;
  recP75: number;
  recBandLow: number;
  recBandRange: number;
  ateMed: number;
  abandMed: number;
  slaMed: number;
  tmoMed: number;
  forecast: number;
  hcProg: number;
  hcReal: number;
}

export interface AgentDayRow {
  id: string;
  name: string;
  ateHoje: number;
  ateBaseMed: number;
  devPct: number;
  tmoHoje: number;
  tmoBaseMed: number;
  aderencia: number;
  ocupacion: number;
  status: "ok" | "low" | "high";
}

export interface Agent {
  id: string;
  name: string;
  serviceId: string;
}

// payload shapes returned by the API and cached client-side
export interface MetaPayload {
  years: number[];
  monthsByYear: Record<string, number[]>;
  daysByMonth?: Record<string, number[]>; // "YYYY-MM" → [días con datos]
  servicios: string[]; // CLIENTES (client_code) — rotulado "Cliente" en la UI
  campanas: string[];
  campaignClient?: Record<string, string>; // campaign_code → client_code
  agents: Agent[];
  maxDate: string | null; // latest call_date with data (YYYY-MM-DD)
}

export interface AggPayload {
  kpis: Kpis;
  kpisPrev: Kpis;
  monthly: MonthlyRow[];
  franjas: FranjaRow[];
  heat: HeatCell[];
  tips: TipRow[];
}

export interface DayPayload {
  series: SlotRow[];
  agents: AgentDayRow[];
}

export const EMPTY_KPIS: Kpis = {
  recibidas: 0,
  atendidas: 0,
  abandonadas: 0,
  sla150: 0,
  tmeSec: 0,
  tmoSec: 0,
  tmhSec: 0,
  conversionPct: 0,
};

// ---- derived helpers ----

export const atencionPct = (k: Kpis) =>
  k.recibidas > 0 ? (k.atendidas / k.recibidas) * 100 : 0;

export const abandonoPct = (k: Kpis) =>
  k.recibidas > 0 ? (k.abandonadas / k.recibidas) * 100 : 0;

export const slaPct = (k: Kpis) =>
  k.atendidas > 0 ? (k.sla150 / k.atendidas) * 100 : 0;
