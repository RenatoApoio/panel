import "server-only";
import { bqQuery, num, FACT_TABLE, DIM_CAMPAIGN, BASE_SCOPE, SILVER_JOIN } from "./bq";
import type {
  AggPayload,
  AgentDayRow,
  DayPayload,
  FranjaRow,
  HeatCell,
  Kpis,
  MetaPayload,
  MonthlyRow,
  SlotRow,
  TipRow,
  Filters,
} from "./types";
import { EMPTY_KPIS } from "./types";

const MONTH_LABELS = [
  "", "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

// FROM compartido: hecho + silver (is_ghost oficial) + dimensión de campaña (CLIENTE).
// Ambos LEFT JOIN sobre claves únicas (interaction_id is_current / campaign_code) → no abre filas.
const FROM = `\`${FACT_TABLE}\` f ${SILVER_JOIN} LEFT JOIN \`${DIM_CAMPAIGN}\` d ON f.campaign = d.campaign_code`;

// start_date está em UTC na fonte; a operação é UTC-3. Converter para hora LOCAL
// antes de extrair hora/minuto/dia-da-semana (franjas, mapa de calor, intradía).
const TZ = "America/Asuncion";
const LOCAL_START = `DATETIME(TIMESTAMP(f.start_date), '${TZ}')`;
// Data LOCAL da interação (o date_start da fonte é UTC → erra ~0,7% na virada do dia).
// start_date nunca é nulo em escopo, então é seguro derivar daqui.
const LOCAL_DATE = `DATE(${LOCAL_START})`;

// Aggregated metric expressions (FLOAT64 so the client returns JS numbers).
//  recibidas   = interacciones en alcance        (COUNT *)
//  atendidas   = is_taken
//  abandonadas = is_abandoned
//  sla150      = atendidas con is_sl_positive
//  tmeSec      = espera media (waiting_time_sec)
//  tmoSec      = operación = atención + wrapup
//  tmhSec      = habla = attention_time_sec
//  conversion  = is_disposition_goal / total
const METRICS = `
  CAST(COUNT(*) AS FLOAT64) AS recibidas,
  CAST(COUNTIF(f.is_taken) AS FLOAT64) AS atendidas,
  CAST(COUNTIF(f.is_abandoned) AS FLOAT64) AS abandonadas,
  CAST(COUNTIF(f.is_taken AND f.is_sl_positive) AS FLOAT64) AS sla150,
  IFNULL(SAFE_DIVIDE(SUM(IF(f.is_taken, f.waiting_time_sec, 0)), COUNTIF(f.is_taken)), 0) AS tmeSec,
  IFNULL(SAFE_DIVIDE(SUM(IF(f.is_taken, f.attention_time_sec + f.wrapup_time_sec, 0)), COUNTIF(f.is_taken)), 0) AS tmoSec,
  IFNULL(SAFE_DIVIDE(SUM(IF(f.is_taken, f.attention_time_sec, 0)), COUNTIF(f.is_taken)), 0) AS tmhSec,
  IFNULL(SAFE_DIVIDE(COUNTIF(f.is_disposition_goal), COUNT(*)) * 100, 0) AS conversionPct
`;

function mapKpis(r: Record<string, unknown> | undefined): Kpis {
  if (!r) return { ...EMPTY_KPIS };
  return {
    recibidas: num(r.recibidas),
    atendidas: num(r.atendidas),
    abandonadas: num(r.abandonadas),
    sla150: num(r.sla150),
    tmeSec: Math.round(num(r.tmeSec)),
    tmoSec: Math.round(num(r.tmoSec)),
    tmhSec: Math.round(num(r.tmhSec)),
    conversionPct: num(r.conversionPct),
  };
}

// Build WHERE conditions from filters. includeMonth=false for the monthly trend
// (filtra apenas por ano(s) dos meses selecionados, p/ mostrar a curva completa).
// NOTA: f.serviceId transporta el CLIENTE (client_code); f.campaignIds = campañas.
// tokens de período por granularidade
const yearsOf = (p: string[]) => p.filter((x) => x.length === 4);
const monthsOf = (p: string[]) => p.filter((x) => x.length === 7);
const daysOf = (p: string[]) => p.filter((x) => x.length === 10);

function whereOf(f: Filters, includeMonth = true) {
  const cond = [BASE_SCOPE];
  const params: Record<string, unknown> = {};
  const years = yearsOf(f.periods);
  const months = monthsOf(f.periods);
  const days = daysOf(f.periods);

  if (includeMonth) {
    // filtro de fecha = UNIÓN (OR) de los tokens seleccionados (año/mes/día)
    const ors: string[] = [];
    if (years.length) { ors.push(`CAST(EXTRACT(YEAR FROM ${LOCAL_DATE}) AS STRING) IN UNNEST(@years)`); params.years = years; }
    if (months.length) { ors.push(`FORMAT_DATE('%Y-%m', ${LOCAL_DATE}) IN UNNEST(@months)`); params.months = months; }
    if (days.length) { ors.push(`FORMAT_DATE('%Y-%m-%d', ${LOCAL_DATE}) IN UNNEST(@days)`); params.days = days; }
    if (ors.length) cond.push("(" + ors.join(" OR ") + ")");
  } else {
    // tendência mensal: restringe aos ANOS envolvidos na seleção (ou todos)
    const allYears = [...new Set(f.periods.map((p) => p.slice(0, 4)))];
    if (allYears.length) {
      cond.push(`CAST(EXTRACT(YEAR FROM ${LOCAL_DATE}) AS STRING) IN UNNEST(@yall)`);
      params.yall = allYears;
    }
  }
  if (f.serviceId !== "ALL") {
    cond.push("d.client_code = @cliente");
    params.cliente = f.serviceId;
  }
  if (f.campaignIds.length) {
    cond.push("f.campaign IN UNNEST(@campanas)");
    params.campanas = f.campaignIds;
  }
  return { clause: "WHERE " + cond.join(" AND "), params };
}

const slotLabel = (slot: number) => {
  const sm = slot * 30;
  const em = sm + 30;
  const hhmm = (m: number) =>
    `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { label: hhmm(sm), full: `${hhmm(sm)} - ${hhmm(em)}` };
};

// ---- META (filter options) ----

export async function getMeta(): Promise<MetaPayload> {
  const [ym, days, cli, camp, ag, mx] = await Promise.all([
    bqQuery(`SELECT DISTINCT EXTRACT(YEAR FROM ${LOCAL_DATE}) AS y, EXTRACT(MONTH FROM ${LOCAL_DATE}) AS m FROM \`${FACT_TABLE}\` f ${SILVER_JOIN} WHERE ${BASE_SCOPE} AND ${LOCAL_DATE} IS NOT NULL ORDER BY y, m`),
    bqQuery(`SELECT DISTINCT FORMAT_DATE('%Y-%m', ${LOCAL_DATE}) AS ym, EXTRACT(DAY FROM ${LOCAL_DATE}) AS d FROM \`${FACT_TABLE}\` f ${SILVER_JOIN} WHERE ${BASE_SCOPE} AND ${LOCAL_DATE} IS NOT NULL ORDER BY ym, d`),
    // clientes desde la dimensión (fuente canónica del cliente)
    bqQuery(`SELECT DISTINCT client_code AS v FROM \`${DIM_CAMPAIGN}\` WHERE client_code IS NOT NULL ORDER BY v`),
    bqQuery(`SELECT campaign_code AS v, client_code AS c FROM \`${DIM_CAMPAIGN}\` WHERE campaign_code IS NOT NULL ORDER BY v`),
    bqQuery(`SELECT DISTINCT f.first_take_agent AS v FROM \`${FACT_TABLE}\` f ${SILVER_JOIN} WHERE ${BASE_SCOPE} AND f.first_take_agent IS NOT NULL ORDER BY v LIMIT 200`),
    bqQuery(`SELECT CAST(MAX(${LOCAL_DATE}) AS STRING) AS d FROM \`${FACT_TABLE}\` f ${SILVER_JOIN} WHERE ${BASE_SCOPE}`),
  ]);
  const years = [...new Set(ym.map((r) => num(r.y)))].sort((a, b) => a - b);
  const monthsByYear: Record<string, number[]> = {};
  for (const r of ym) {
    const y = String(num(r.y));
    (monthsByYear[y] ||= []).push(num(r.m));
  }
  const daysByMonth: Record<string, number[]> = {};
  for (const r of days) {
    const ym = String(r.ym);
    (daysByMonth[ym] ||= []).push(num(r.d));
  }
  return {
    years: years.length ? years : [new Date().getFullYear()],
    monthsByYear,
    daysByMonth,
    // servicios[] transporta los CLIENTES (client_code) — la UI lo rotula "Cliente"
    servicios: cli.map((r) => String(r.v)),
    campanas: camp.map((r) => String(r.v)),
    // mapa campaña → cliente, para filtrar campañas por el cliente elegido
    campaignClient: Object.fromEntries(camp.map((r) => [String(r.v), String(r.c)])),
    agents: ag.map((r) => ({ id: String(r.v), name: String(r.v), serviceId: "ALL" })),
    maxDate: mx[0]?.d ? String(mx[0].d) : null,
  };
}

// ---- AGGREGATES (Resumen / Franja / Mapa / Tipificaciones / Detalle) ----

// "Período anterior" para el comparativo (↑/↓). Funciona cuando la selección es
// homogénea (solo días, solo meses o solo años); si es mixta o vacía, no compara.
function prevFilters(f: Filters): Filters {
  const years = yearsOf(f.periods);
  const months = monthsOf(f.periods);
  const days = daysOf(f.periods);

  // solo días → los N días contiguos antes del más temprano
  if (days.length && !months.length && !years.length) {
    const n = days.length;
    const earliest = [...days].sort()[0];
    const prev = Array.from({ length: n }, (_, k) => shiftDays(earliest, -(k + 1)));
    return { ...f, periods: prev.sort() };
  }
  // solo meses → los N meses antes del más temprano
  if (months.length && !days.length && !years.length) {
    const n = months.length;
    const [y0, m0] = [...months].sort()[0].split("-").map(Number);
    const prev: string[] = [];
    for (let k = 1; k <= n; k++) {
      let mm = m0 - k, yy = y0;
      while (mm < 1) { mm += 12; yy--; }
      prev.push(`${yy}-${String(mm).padStart(2, "0")}`);
    }
    return { ...f, periods: prev.sort() };
  }
  // solo años → cada año - 1
  if (years.length && !months.length && !days.length) {
    return { ...f, periods: years.map((y) => String(Number(y) - 1)) };
  }
  // mixto o vacío: sin comparación clara
  return { ...f };
}

async function kpisOf(f: Filters): Promise<Kpis> {
  const { clause, params } = whereOf(f);
  const rows = await bqQuery(`SELECT ${METRICS} FROM ${FROM} ${clause}`, params);
  return mapKpis(rows[0]);
}

export async function getAggregates(f: Filters): Promise<AggPayload> {
  const wFull = whereOf(f, true);
  const wYear = whereOf(f, false);

  const [kpis, kpisPrev, monthlyRows, franjaRows, heatRows, tipRows] = await Promise.all([
    kpisOf(f),
    kpisOf(prevFilters(f)),
    bqQuery(`SELECT EXTRACT(YEAR FROM ${LOCAL_DATE}) AS y, EXTRACT(MONTH FROM ${LOCAL_DATE}) AS m, ${METRICS} FROM ${FROM} ${wYear.clause} GROUP BY y, m ORDER BY y, m`, wYear.params),
    bqQuery(`SELECT DIV(EXTRACT(HOUR FROM ${LOCAL_START}) * 60 + EXTRACT(MINUTE FROM ${LOCAL_START}), 30) AS slot, ${METRICS} FROM ${FROM} ${wFull.clause} AND f.start_date IS NOT NULL GROUP BY slot ORDER BY slot`, wFull.params),
    bqQuery(`SELECT EXTRACT(DAYOFWEEK FROM ${LOCAL_START}) AS dn, EXTRACT(HOUR FROM ${LOCAL_START}) AS h, CAST(COUNT(*) AS FLOAT64) AS rec, IFNULL(SAFE_DIVIDE(COUNTIF(f.is_taken), COUNT(*)) * 100, 0) AS atencion FROM ${FROM} ${wFull.clause} AND f.start_date IS NOT NULL GROUP BY dn, h`, wFull.params),
    bqQuery(`SELECT IFNULL(NULLIF(SPLIT(f.disposition_tree_path, '/')[SAFE_OFFSET(1)], ''), '(Sin tipificar)') AS cat, CAST(COUNT(*) AS FLOAT64) AS n FROM ${FROM} ${wFull.clause} AND f.is_taken GROUP BY cat ORDER BY n DESC LIMIT 12`, wFull.params),
  ]);

  const monthly: MonthlyRow[] = monthlyRows.map((r) => {
    const m = num(r.m);
    return { ...mapKpis(r), year: num(r.y), month: m, monthLabel: MONTH_LABELS[m] ?? String(m) };
  });

  const franjas: FranjaRow[] = franjaRows.map((r) => {
    const { full } = slotLabel(num(r.slot));
    return { ...mapKpis(r), tramo: full };
  });

  const heat: HeatCell[] = heatRows.map((r) => {
    const dn = num(r.dn); // 1=Dom .. 7=Sáb
    return { weekday: (dn + 5) % 7, hour: num(r.h), recibidas: num(r.rec), atencionPct: num(r.atencion) };
  });

  const tips: TipRow[] = tipRows.map((r) => ({ id: String(r.cat), label: String(r.cat), count: num(r.n) }));

  return { kpis, kpisPrev, monthly, franjas, heat, tips };
}

// ---- DAY (Seguimiento) ----

function shiftDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function getDay(
  dateStr: string,
  f: Filters,
  agentId: string,
  weeks: number,
): Promise<DayPayload> {
  // scope conditions (cliente/campaña) shared by actuals + baseline
  const scope: string[] = [];
  const params: Record<string, unknown> = { date: dateStr };
  if (f.serviceId !== "ALL") { scope.push("d.client_code = @cliente"); params.cliente = f.serviceId; }
  if (f.campaignIds.length) { scope.push("f.campaign IN UNNEST(@campanas)"); params.campanas = f.campaignIds; }
  const agentCond = agentId !== "ALL" ? " AND f.first_take_agent = @agent" : "";
  if (agentId !== "ALL") params.agent = agentId;
  const scopeClause = scope.length ? " AND " + scope.join(" AND ") : "";

  const SLOT = `DIV(EXTRACT(HOUR FROM ${LOCAL_START}) * 60 + EXTRACT(MINUTE FROM ${LOCAL_START}), 30)`;

  // baseline dates: same weekday, previous N weeks
  const dates: string[] = [];
  for (let k = 1; k <= weeks; k++) dates.push(shiftDays(dateStr, -7 * k));
  params.dates = dates;

  const [actualRows, baseRows, agentRows] = await Promise.all([
    bqQuery(`SELECT ${SLOT} AS slot, ${METRICS} FROM ${FROM} WHERE ${BASE_SCOPE} AND ${LOCAL_DATE} = @date${scopeClause}${agentCond} AND f.start_date IS NOT NULL GROUP BY slot ORDER BY slot`, params),
    bqQuery(`
      WITH per_day AS (
        SELECT ${LOCAL_DATE} AS call_date, ${SLOT} AS slot,
          CAST(COUNT(*) AS FLOAT64) AS rec,
          CAST(COUNTIF(f.is_taken) AS FLOAT64) AS ate,
          CAST(COUNTIF(f.is_abandoned) AS FLOAT64) AS aband,
          IFNULL(SAFE_DIVIDE(COUNTIF(f.is_taken AND f.is_sl_positive), COUNTIF(f.is_taken)) * 100, 0) AS slap,
          IFNULL(SAFE_DIVIDE(SUM(IF(f.is_taken, f.attention_time_sec + f.wrapup_time_sec, 0)), COUNTIF(f.is_taken)), 0) AS tmo
        FROM ${FROM}
        WHERE ${BASE_SCOPE} AND FORMAT_DATE('%Y-%m-%d', ${LOCAL_DATE}) IN UNNEST(@dates)${scopeClause}${agentCond} AND f.start_date IS NOT NULL
        GROUP BY call_date, slot)
      SELECT slot,
        APPROX_QUANTILES(rec, 100)[OFFSET(50)] AS recMed,
        APPROX_QUANTILES(rec, 100)[OFFSET(25)] AS recP25,
        APPROX_QUANTILES(rec, 100)[OFFSET(75)] AS recP75,
        APPROX_QUANTILES(ate, 100)[OFFSET(50)] AS ateMed,
        APPROX_QUANTILES(aband, 100)[OFFSET(50)] AS abandMed,
        APPROX_QUANTILES(slap, 100)[OFFSET(50)] AS slaMed,
        APPROX_QUANTILES(tmo, 100)[OFFSET(50)] AS tmoMed
      FROM per_day GROUP BY slot ORDER BY slot`, params),
    bqQuery(`SELECT f.first_take_agent AS agent, CAST(COUNTIF(f.is_taken) AS FLOAT64) AS ate, IFNULL(SAFE_DIVIDE(SUM(IF(f.is_taken, f.attention_time_sec + f.wrapup_time_sec, 0)), COUNTIF(f.is_taken)), 0) AS tmo FROM ${FROM} WHERE ${BASE_SCOPE} AND ${LOCAL_DATE} = @date${scopeClause} AND f.first_take_agent IS NOT NULL GROUP BY agent ORDER BY ate DESC LIMIT 50`, params),
  ]);

  const baseBySlot = new Map<number, Record<string, unknown>>();
  for (const r of baseRows) baseBySlot.set(num(r.slot), r);
  const actualBySlot = new Map<number, Record<string, unknown>>();
  for (const r of actualRows) actualBySlot.set(num(r.slot), r);

  // contiguous full day (48 half-hour slots) so array index === slot index
  const ordered = Array.from({ length: 48 }, (_, i) => i);

  const series: SlotRow[] = ordered.map((slot) => {
    const a = actualBySlot.get(slot);
    const b = baseBySlot.get(slot);
    const { label, full } = slotLabel(slot);
    const ak = mapKpis(a);
    const p25 = Math.round(num(b?.recP25));
    const p75 = Math.round(num(b?.recP75));
    return {
      i: slot,
      label,
      full,
      rec: ak.recibidas,
      ate: ak.atendidas,
      aband: ak.abandonadas,
      slaPct: ak.atendidas > 0 ? (ak.sla150 / ak.atendidas) * 100 : 0,
      tmeSec: ak.tmeSec,
      tmoSec: ak.tmoSec,
      recMed: Math.round(num(b?.recMed)),
      recP25: p25,
      recP75: p75,
      recBandLow: p25,
      recBandRange: Math.max(0, p75 - p25),
      ateMed: Math.round(num(b?.ateMed)),
      abandMed: Math.round(num(b?.abandMed)),
      slaMed: num(b?.slaMed),
      tmoMed: Math.round(num(b?.tmoMed)),
      forecast: 0, // WFM: base futura, sin datos
      hcProg: 0,
      hcReal: 0,
    };
  });

  // agent ranking (today only; baseline left at 0 until more history exists)
  const agents: AgentDayRow[] = agentRows.map((r) => {
    const ate = num(r.ate);
    const tmo = Math.round(num(r.tmo));
    return {
      id: String(r.agent),
      name: String(r.agent),
      ateHoje: ate,
      ateBaseMed: 0,
      devPct: 0,
      tmoHoje: tmo,
      tmoBaseMed: 0,
      aderencia: 0,
      ocupacion: 0,
      status: "ok",
    };
  });

  return { series, agents };
}
