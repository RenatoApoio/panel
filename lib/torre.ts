// ---------------------------------------------------------------------------
// TORRE DE CONTROL — capa de datos + lógica operacional (cockpit casi real-time)
//
// Cruza la PROGRAMACIÓN interna (informes_personas) contra los ESTADOS reales
// del Inconcert (tab_estado_agente) para producir adherencia, desvíos, alertas
// y el detalle (drill-down) de origen de cada métrica.
//
// Hoy los datos son SINTÉTICOS y DETERMINÍSTICOS (mismo esquema PRNG que
// lib/daily.ts) para que el panel sea navegable sin base de datos.
//
// *** PUNTO DE CAMBIO A DATOS REALES (SQL Server) ***
// Reemplazar SOLO los selectores públicos del final (getTorreSnapshot /
// drill*) por consultas al SQL Server. Las queries listas para producción y
// los índices sugeridos están en  sql/torre.sql . El vínculo es:
//     informes_personas.UserInconcert = tab_estado_agente.agente
//     informes_personas.Fecha        = CAST(tab_estado_agente.fechainicio AS DATE)
// La capa de componentes sólo depende de estos selectores: el resto del panel
// no cambia cuando se conecte la base real.
// ---------------------------------------------------------------------------

// ---- PRNG determinístico (idéntico a lib/data.ts / lib/daily.ts) ----

function hash(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h ^= h >>> 16) >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length)];

// ---------------------------------------------------------------------------
// Reglas de negocio (tolerancias y clasificación de estados)
// ---------------------------------------------------------------------------

/** Delay medio del feed (~2 min). No se considera desvío nada por debajo. */
export const TOLERANCIA_MIN = 2;
/** Umbral mínimo para emitir alerta (nada < 5 min es error). */
export const ALERTA_MIN = 5;

/** Estados productivos del Inconcert. */
export const PRODUCTIVOS = ["Disponible", "Conectado", "En Línea No ACD"] as const;
/** Estados de pausa / improductivos. */
export const PAUSAS = ["Break", "Toilette", "Asesoramiento", "Pausa", "Fuera de Fila"] as const;

/** Límite permitido por tipo de pausa (minutos). */
const LIMITE_PAUSA: Record<string, number> = {
  Break: 15,
  Toilette: 8,
  Pausa: 20,
  Asesoramiento: 40,
  "Fuera de Fila": 10,
};

const PRODUCTIVO_SET = new Set<string>(PRODUCTIVOS);
const PAUSA_SET = new Set<string>(PAUSAS);
export const esProductivo = (estado: string) => PRODUCTIVO_SET.has(estado);
export const esPausa = (estado: string) => PAUSA_SET.has(estado);
/** Límite permitido (min) para un tipo de pausa; 0 si no es pausa. */
export const limitePausa = (estado: string) => LIMITE_PAUSA[estado] ?? 0;

export type Severidad = "Crítico" | "Alto" | "Medio" | "Bajo";
const SEV_RANK: Record<Severidad, number> = { Crítico: 3, Alto: 2, Medio: 1, Bajo: 0 };
export const sevRank = (s: Severidad) => SEV_RANK[s];

// ---------------------------------------------------------------------------
// Catálogos sintéticos
// ---------------------------------------------------------------------------

const SUPERVISORES = [
  "Ana Rivas",
  "Bruno Sosa",
  "Carla Núñez",
  "Diego Paz",
  "Elena Vidal",
  "Favio Ruiz",
];

const CAMPANAS = [
  "ROSSI_INBOUND",
  "ROSSI_RESULTADO",
  "AGENDA_RM",
  "CARREFOUR_PUNTOS",
  "APIBRASIL_SAC",
  "FINOPS_COB30",
];

const ACDS = ["INCONCERT_A", "INCONCERT_B"];

const NOMBRES = [
  "Ana", "Bruno", "Carla", "Diego", "Elena", "Favio", "Gabriela", "Hugo",
  "Inés", "Julián", "Karen", "Lucas", "Marta", "Nicolás", "Olivia", "Pablo",
  "Rocío", "Sergio", "Tamara", "Valeria",
];
const APELLIDOS = [
  "Gómez", "Martínez", "Ríos", "Suárez", "Torres", "Vega", "López", "Pérez",
  "Acosta", "Benítez", "Cabrera", "Duarte",
];

const N_AGENTES = 48;

export interface TorreAgent {
  personaId: number;
  userInconcert: string;
  nombre: string;
  supervisor: string;
  acd: string;
  campana: string; // campaña programada
}

// Roster estable (no depende de la fecha). Cacheado.
let ROSTER_CACHE: TorreAgent[] | null = null;
function roster(): TorreAgent[] {
  if (ROSTER_CACHE) return ROSTER_CACHE;
  const r = rng(hash("torre-roster"));
  const list: TorreAgent[] = [];
  for (let i = 0; i < N_AGENTES; i++) {
    const nombre = `${pick(r, NOMBRES)} ${pick(r, APELLIDOS)}`;
    list.push({
      personaId: 1000 + i,
      userInconcert: `agt${String(i + 1).padStart(3, "0")}`,
      nombre,
      supervisor: SUPERVISORES[i % SUPERVISORES.length],
      acd: pick(r, ACDS),
      campana: CAMPANAS[i % CAMPANAS.length],
    });
  }
  ROSTER_CACHE = list;
  return list;
}

export const supervisores = () => [...SUPERVISORES];
export const campanas = () => [...CAMPANAS];
export const agentesCatalogo = () =>
  roster().map((a) => ({ id: a.userInconcert, label: a.nombre }));

// ---------------------------------------------------------------------------
// Tipos de dominio (espejo de las tablas de origen)
// ---------------------------------------------------------------------------

/** Espejo de informes_personas (programación). */
export interface ProgRow {
  PersonaId: number;
  Supervisor: string;
  UserInconcert: string;
  NombreCompleto: string;
  Acd: string;
  Campana: string;
  Fecha: string; // YYYY-MM-DD
  EntradaProg: string; // HH:MM
  SalidaProg: string; // HH:MM
  persona_tipo_recurso_id: number;
  Breaks: number;
  Coachings: number;
  // auxiliares de cálculo (no existen en la tabla; derivados)
  _entradaMin: number;
  _salidaMin: number;
  _breakWindows: [number, number][]; // ventanas de pausa programadas (min)
  _noShow: boolean;
}

/** Espejo de tab_estado_agente (estados reales). */
export interface EstadoEvent {
  id: number;
  campana: string;
  agente: string; // UserInconcert
  fechainicio: string; // YYYY-MM-DD HH:MM:SS
  fechafin: string;
  estadoagente: string;
  Prog: number;
  // auxiliares
  _iniMin: number;
  _finMin: number;
}

export interface Desvio {
  tipo: string;
  minutos: number;
  severidad: Severidad;
  detalle: string;
}

/** Fila operacional consolidada por agente (programación × real). */
export interface AgentOps {
  personaId: number;
  agente: string; // UserInconcert
  nombre: string;
  supervisor: string;
  acd: string;
  campanaProg: string;
  campanaReal: string; // campaña del estado actual / última
  entradaProg: string;
  salidaProg: string;
  primerLogin: string | null;
  ultimoEstado: string;
  ultimoEstadoFin: string | null;
  statusActual: string; // estado vigente (o "Sin Login" / "Desconectado")
  statusCat: "disponible" | "conectado" | "pausa" | "sinLogin" | "desconectado";
  sinLogin: boolean;
  minProgramados: number;
  minLogados: number;
  minProductivos: number;
  minImproductivos: number;
  aderencia: number; // %
  atrasoEntrada: number; // min
  salidaAnticipada: number; // min
  pausaExcedida: number; // min por encima del límite
  pausasFuera: number; // cantidad de pausas fuera de ventana
  campanaDivergMin: number; // min en campaña distinta a la programada
  foraEscalaMin: number; // min logado fuera de la ventana programada
  desvios: Desvio[];
  severidad: Severidad;
  alerta: string; // desvío principal (texto)
  score: number; // ponderación para ranking
  events: EstadoEvent[]; // origen para drill-down
}

export interface StatusSlice {
  key: string;
  label: string;
  value: number;
  cat: AgentOps["statusCat"] | "improductivo";
}

export interface SupervisorAgg {
  supervisor: string;
  aderencia: number;
  agentes: number;
  alertas: number;
}

export interface CampaignAgg {
  campana: string;
  aderencia: number;
  agentes: number;
}

export interface EvolutionPoint {
  slot: number;
  label: string;
  productivos: number;
  pausa: number;
  sinActividad: number;
}

export interface TorreCards {
  programados: number;
  logados: number;
  sinLogin: number;
  enPausa: number;
  disponibles: number;
  conectados: number;
  foraEscala: number;
  campanaDivergente: number;
  alertasCriticas: number;
  aderenciaMedia: number;
}

export interface TorreScope {
  supervisor: string; // "ALL" | nombre
  campana: string; // "ALL" | campaña
  agente: string; // "ALL" | UserInconcert
}

export interface TorreSnapshot {
  fecha: string;
  nowMin: number;
  isToday: boolean;
  agents: AgentOps[];
  cards: TorreCards;
  statusDist: StatusSlice[];
  bySupervisor: SupervisorAgg[];
  byCampaign: CampaignAgg[];
  evolution: EvolutionPoint[];
  ranking: AgentOps[];
}

// ---------------------------------------------------------------------------
// Helpers de tiempo / intervalos
// ---------------------------------------------------------------------------

const DAY_START = 6 * 60; // 06:00
const DAY_END = 22 * 60; // 22:00

const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const hhmmss = (dateStr: string, min: number) => `${dateStr} ${hhmm(min)}:00`;

type Interval = [number, number];
function clip(iv: Interval, lo: number, hi: number): Interval | null {
  const a = Math.max(iv[0], lo);
  const b = Math.min(iv[1], hi);
  return b > a ? [a, b] : null;
}
/** Une intervalos solapados/duplicados para no inflar los minutos. */
function mergeIntervals(ivs: Interval[]): Interval[] {
  if (ivs.length === 0) return [];
  const sorted = [...ivs].sort((x, y) => x[0] - y[0]);
  const out: Interval[] = [[...sorted[0]] as Interval];
  for (let i = 1; i < sorted.length; i++) {
    const last = out[out.length - 1];
    if (sorted[i][0] <= last[1]) last[1] = Math.max(last[1], sorted[i][1]);
    else out.push([...sorted[i]] as Interval);
  }
  return out;
}
const sumLen = (ivs: Interval[]) => ivs.reduce((s, [a, b]) => s + (b - a), 0);

/** Índice del slot de 30 min (06:00–22:00). -1 fuera de rango. */
export function currentSlotIndex(now: Date): number {
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins < DAY_START) return -1;
  const idx = Math.floor((mins - DAY_START) / 30);
  return idx > 31 ? 31 : idx;
}

export const todayStr = (() => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
})();

// ---------------------------------------------------------------------------
// Generación sintética: programación + estados de un agente en una fecha
// ---------------------------------------------------------------------------

const ENTRADAS = [360, 420, 480, 540]; // 06,07,08,09
const DURACIONES = [360, 420, 480]; // 6,7,8 h

function buildProg(agent: TorreAgent, dateStr: string): ProgRow {
  const r = rng(hash(`prog|${agent.userInconcert}|${dateStr}`));
  const entradaMin = pick(r, ENTRADAS);
  const salidaMin = Math.min(DAY_END, entradaMin + pick(r, DURACIONES));
  const breaks = r() > 0.5 ? 2 : 1;
  const coachings = r() > 0.7 ? 1 : 0;
  // ventanas de pausa programadas (reparten el turno)
  const breakWindows: [number, number][] = [];
  const span = salidaMin - entradaMin;
  for (let b = 0; b < breaks; b++) {
    const center = entradaMin + Math.round((span * (b + 1)) / (breaks + 1));
    breakWindows.push([center - 30, center + 30]);
  }
  const noShow = r() < 0.08; // ~8% sin login

  return {
    PersonaId: agent.personaId,
    Supervisor: agent.supervisor,
    UserInconcert: agent.userInconcert,
    NombreCompleto: agent.nombre,
    Acd: agent.acd,
    Campana: agent.campana,
    Fecha: dateStr,
    EntradaProg: hhmm(entradaMin),
    SalidaProg: hhmm(salidaMin),
    persona_tipo_recurso_id: 1 + (agent.personaId % 3),
    Breaks: breaks,
    Coachings: coachings,
    _entradaMin: entradaMin,
    _salidaMin: salidaMin,
    _breakWindows: breakWindows,
    _noShow: noShow,
  };
}

const EVENT_ID_BASE = 5_000_000; // id incremental sintético, estable por fecha

function buildEvents(
  prog: ProgRow,
  agent: TorreAgent,
  dateStr: string,
  cutoffMin: number,
): EstadoEvent[] {
  if (prog._noShow) return [];
  const r = rng(hash(`evt|${agent.userInconcert}|${dateStr}`));

  // atraso/adelanto de entrada
  let delay = Math.round(r() * 6 - 3); // ±3 (dentro de tolerancia)
  if (r() < 0.18) delay = 6 + Math.floor(r() * 22); // atraso 6..28
  else if (r() < 0.12) delay = -(6 + Math.floor(r() * 10)); // adelanto
  const firstLogin = Math.max(DAY_START, prog._entradaMin + delay);

  // salida real (a veces anticipada)
  let salidaReal = prog._salidaMin + Math.round(r() * 6 - 3);
  if (r() < 0.12) salidaReal = prog._salidaMin - (6 + Math.floor(r() * 16)); // anticipada
  salidaReal = Math.min(DAY_END, salidaReal);

  // ¿campaña divergente durante un tramo?
  const divergente = r() < 0.14;
  const divStart = firstLogin + 40 + Math.floor(r() * 120);
  const divEnd = divStart + 12 + Math.floor(r() * 40);
  const otras = CAMPANAS.filter((c) => c !== prog.Campana);
  const campDiv = pick(r, otras);

  const events: EstadoEvent[] = [];
  const seedBase = hash(`evtid|${agent.userInconcert}|${dateStr}`) % 100000;
  let idCounter = EVENT_ID_BASE + seedBase * 100;

  let t = firstLogin;
  const hardEnd = Math.min(salidaReal, cutoffMin);

  const push = (ini: number, fin: number, estado: string) => {
    const realFin = Math.min(fin, cutoffMin);
    if (realFin <= ini) return;
    const campana =
      divergente && ini < divEnd && realFin > divStart ? campDiv : prog.Campana;
    events.push({
      id: idCounter++,
      campana,
      agente: agent.userInconcert,
      fechainicio: hhmmss(dateStr, ini),
      fechafin: hhmmss(dateStr, realFin),
      estadoagente: estado,
      Prog: 1,
      _iniMin: ini,
      _finMin: realFin,
    });
  };

  let guard = 0;
  while (t < hardEnd && guard < 24) {
    guard++;
    // bloque productivo
    const prodLen = 20 + Math.floor(r() * 55);
    const prodState =
      r() < 0.65 ? "Disponible" : r() < 0.85 ? "Conectado" : "En Línea No ACD";
    const prodEnd = Math.min(t + prodLen, hardEnd);
    push(t, prodEnd, prodState);
    t = prodEnd;
    if (t >= hardEnd) break;

    // pausa (a veces fuera de ventana / excedida)
    const tipo = pick(r, [...PAUSAS]);
    const limite = LIMITE_PAUSA[tipo] ?? 15;
    let pausaLen = Math.max(4, Math.round(limite * (0.5 + r() * 0.7)));
    if (r() < 0.22) pausaLen = limite + 6 + Math.floor(r() * 18); // excedida
    const pausaEnd = Math.min(t + pausaLen, hardEnd);
    push(t, pausaEnd, tipo);
    t = pausaEnd;
  }

  return events;
}

// ---------------------------------------------------------------------------
// Consolidación operacional por agente (cruce programación × real)
// ---------------------------------------------------------------------------

function computeOps(
  prog: ProgRow,
  agent: TorreAgent,
  events: EstadoEvent[],
  cutoffMin: number,
  isToday: boolean,
): AgentOps {
  const minProgramados = prog._salidaMin - prog._entradaMin;
  const win: [number, number] = [prog._entradaMin, prog._salidaMin];

  // Sin login: programado pero sin ningún registro
  const sinLogin = events.length === 0;

  // minutos logados (unión de intervalos clip a la ventana programada)
  const inWindow = events
    .map((e) => clip([e._iniMin, e._finMin], win[0], win[1]))
    .filter((x): x is Interval => x !== null);
  const minLogados = sumLen(mergeIntervals(inWindow));

  // productivos / improductivos (merge para no duplicar solapamientos)
  const prodIv = events
    .filter((e) => esProductivo(e.estadoagente))
    .map((e) => clip([e._iniMin, e._finMin], win[0], win[1]))
    .filter((x): x is Interval => x !== null);
  const improdIv = events
    .filter((e) => !esProductivo(e.estadoagente))
    .map((e) => clip([e._iniMin, e._finMin], win[0], win[1]))
    .filter((x): x is Interval => x !== null);
  const minProductivos = sumLen(mergeIntervals(prodIv));
  const minImproductivos = sumLen(mergeIntervals(improdIv));

  // fuera de escala: minutos logados fuera de la ventana programada
  const foraIv = events.flatMap((e): Interval[] => {
    const out: Interval[] = [];
    if (e._iniMin < win[0]) out.push([e._iniMin, Math.min(e._finMin, win[0])]);
    if (e._finMin > win[1]) out.push([Math.max(e._iniMin, win[1]), e._finMin]);
    return out.filter((iv) => iv[1] > iv[0]);
  });
  const foraEscalaMin = sumLen(mergeIntervals(foraIv));

  // primer login / último estado
  const primerLoginMin = sinLogin ? null : Math.min(...events.map((e) => e._iniMin));
  const lastEv = sinLogin
    ? null
    : events.reduce((a, b) => (b._finMin > a._finMin ? b : a));
  const ultimoEstadoFinMin = lastEv ? lastEv._finMin : null;

  // estado actual (segmento que contiene el corte; si no, desconectado)
  let statusActual = "Sin Login";
  let campanaReal = prog.Campana;
  if (!sinLogin) {
    const cur = events.find((e) => e._iniMin <= cutoffMin && cutoffMin < e._finMin);
    if (cur) {
      statusActual = cur.estadoagente;
      campanaReal = cur.campana;
    } else if (lastEv && cutoffMin >= lastEv._finMin) {
      statusActual = "Desconectado";
      campanaReal = lastEv.campana;
    } else if (lastEv) {
      statusActual = lastEv.estadoagente;
      campanaReal = lastEv.campana;
    }
  }
  const statusCat: AgentOps["statusCat"] = sinLogin
    ? "sinLogin"
    : statusActual === "Desconectado"
      ? "desconectado"
      : statusActual === "Disponible"
        ? "disponible"
        : esProductivo(statusActual)
          ? "conectado"
          : "pausa";

  // atraso de entrada
  const atrasoEntrada =
    !sinLogin && primerLoginMin != null
      ? Math.max(0, primerLoginMin - prog._entradaMin)
      : 0;

  // salida anticipada: sólo si el agente ya no está logado y el turno debería seguir
  let salidaAnticipada = 0;
  if (!sinLogin && ultimoEstadoFinMin != null) {
    const yaSalio = cutoffMin - ultimoEstadoFinMin > 10; // desconectado hace rato
    if (yaSalio || !isToday) {
      salidaAnticipada = Math.max(0, prog._salidaMin - ultimoEstadoFinMin);
    }
  }

  // pausas: tiempo excedido sobre el límite + pausas fuera de ventana programada
  let pausaExcedida = 0;
  let pausasFuera = 0;
  for (const e of events) {
    if (!esPausa(e.estadoagente)) continue;
    const dur = e._finMin - e._iniMin;
    const lim = LIMITE_PAUSA[e.estadoagente] ?? 15;
    if (dur - lim > 0) pausaExcedida += dur - lim;
    const dentro = prog._breakWindows.some(
      ([a, b]) => e._iniMin >= a - ALERTA_MIN && e._iniMin <= b + ALERTA_MIN,
    );
    if (!dentro) pausasFuera++;
  }

  // campaña divergente (minutos en campaña distinta a la programada)
  const campanaDivergMin = sumLen(
    mergeIntervals(
      events
        .filter((e) => e.campana !== prog.Campana)
        .map((e) => [e._iniMin, e._finMin] as Interval),
    ),
  );

  const aderencia =
    minProgramados > 0
      ? Math.round((minProductivos / minProgramados) * 1000) / 10
      : 0;

  // ---- desvíos + severidad ----
  const desvios: Desvio[] = [];
  const sinLoginMin = cutoffMin - prog._entradaMin;
  if (sinLogin && sinLoginMin > ALERTA_MIN) {
    desvios.push({
      tipo: "Sin login",
      minutos: sinLoginMin,
      severidad: sinLoginMin > 15 ? "Crítico" : sinLoginMin > 10 ? "Alto" : "Medio",
      detalle: `Programado ${prog.EntradaProg}, sin registro hace ${sinLoginMin} min`,
    });
  }
  if (atrasoEntrada > ALERTA_MIN) {
    desvios.push({
      tipo: "Atraso de entrada",
      minutos: atrasoEntrada,
      severidad: atrasoEntrada > 10 ? "Alto" : "Medio",
      detalle: `Login ${hhmm(primerLoginMin!)} vs prog. ${prog.EntradaProg}`,
    });
  }
  if (salidaAnticipada > ALERTA_MIN) {
    desvios.push({
      tipo: "Salida anticipada",
      minutos: salidaAnticipada,
      severidad: salidaAnticipada > 10 ? "Alto" : "Medio",
      detalle: `Último registro ${hhmm(ultimoEstadoFinMin!)} vs salida ${prog.SalidaProg}`,
    });
  }
  if (pausaExcedida > ALERTA_MIN) {
    desvios.push({
      tipo: "Pausa excedida",
      minutos: pausaExcedida,
      severidad: "Crítico",
      detalle: `${pausaExcedida} min por encima del límite de pausa`,
    });
  }
  if (pausasFuera > 0) {
    desvios.push({
      tipo: "Pausa fuera de horario",
      minutos: pausasFuera,
      severidad: "Alto",
      detalle: `${pausasFuera} pausa(s) fuera de la ventana programada`,
    });
  }
  if (campanaDivergMin > ALERTA_MIN) {
    desvios.push({
      tipo: "Campaña divergente",
      minutos: campanaDivergMin,
      severidad: campanaDivergMin > 10 ? "Crítico" : "Medio",
      detalle: `Real "${campanaReal}" vs programada "${prog.Campana}"`,
    });
  }
  if (foraEscalaMin > ALERTA_MIN) {
    desvios.push({
      tipo: "Fuera de escala",
      minutos: foraEscalaMin,
      severidad: foraEscalaMin > 15 ? "Crítico" : foraEscalaMin > 10 ? "Alto" : "Medio",
      detalle: `${foraEscalaMin} min logado fuera de ${prog.EntradaProg}–${prog.SalidaProg}`,
    });
  }

  const severidad: Severidad = desvios.length
    ? desvios.reduce<Severidad>(
        (acc, d) => (sevRank(d.severidad) > sevRank(acc) ? d.severidad : acc),
        "Bajo",
      )
    : "Bajo";
  const principal = [...desvios].sort(
    (a, b) => sevRank(b.severidad) - sevRank(a.severidad),
  )[0];
  const alerta = principal ? principal.tipo : "Sin desvíos";
  const score = desvios.reduce((s, d) => s + d.minutos * (sevRank(d.severidad) + 1), 0);

  return {
    personaId: prog.PersonaId,
    agente: agent.userInconcert,
    nombre: agent.nombre,
    supervisor: agent.supervisor,
    acd: agent.acd,
    campanaProg: prog.Campana,
    campanaReal,
    entradaProg: prog.EntradaProg,
    salidaProg: prog.SalidaProg,
    primerLogin: primerLoginMin != null ? hhmm(primerLoginMin) : null,
    ultimoEstado: statusActual,
    ultimoEstadoFin: ultimoEstadoFinMin != null ? hhmm(ultimoEstadoFinMin) : null,
    statusActual,
    statusCat,
    sinLogin,
    minProgramados,
    minLogados,
    minProductivos,
    minImproductivos,
    aderencia,
    atrasoEntrada,
    salidaAnticipada,
    pausaExcedida,
    pausasFuera,
    campanaDivergMin,
    foraEscalaMin,
    desvios,
    severidad,
    alerta,
    score,
    events,
  };
}

// ---------------------------------------------------------------------------
// Selector principal — un único cálculo por (fecha, now, scope)
// ---------------------------------------------------------------------------

const STATUS_LABELS: { key: string; label: string }[] = [
  { key: "Disponible", label: "Disponible" },
  { key: "Conectado", label: "Conectado" },
  { key: "En Línea No ACD", label: "En Línea No ACD" },
  { key: "Break", label: "Break" },
  { key: "Toilette", label: "Toilette" },
  { key: "Asesoramiento", label: "Asesoramiento" },
  { key: "Pausa", label: "Pausa" },
  { key: "Fuera de Fila", label: "Fuera de Fila" },
  { key: "Desconectado", label: "Desconectado" },
  { key: "Sin Login", label: "Sin Login" },
];

function matchesScope(a: AgentOps, scope: TorreScope): boolean {
  if (scope.supervisor !== "ALL" && a.supervisor !== scope.supervisor) return false;
  if (scope.campana !== "ALL" && a.campanaProg !== scope.campana) return false;
  if (scope.agente !== "ALL" && a.agente !== scope.agente) return false;
  return true;
}

/**
 * Snapshot completo de la torre para una fecha, momento y alcance.
 * scope = filtros que recalculan KPIs/gráficos (supervisor/campaña/agente).
 * Los filtros "lente" (status / sólo alertas / severidad) se aplican en la UI
 * sobre snapshot.agents (no alteran los totales de operación).
 */
export function getTorreSnapshot(
  dateStr: string,
  now: Date,
  scope: TorreScope = { supervisor: "ALL", campana: "ALL", agente: "ALL" },
): TorreSnapshot {
  const isToday = dateStr === todayStr;
  const nowMin = isToday
    ? Math.min(DAY_END, Math.max(DAY_START, now.getHours() * 60 + now.getMinutes()))
    : DAY_END;

  const all = roster().map((agent) => {
    const prog = buildProg(agent, dateStr);
    const events = buildEvents(prog, agent, dateStr, nowMin);
    return computeOps(prog, agent, events, nowMin, isToday);
  });
  const agents = all.filter((a) => matchesScope(a, scope));

  // ---- cards ----
  const logadosArr = agents.filter((a) => !a.sinLogin);
  const conectadosArr = agents.filter(
    (a) => a.statusCat === "disponible" || a.statusCat === "conectado",
  );
  const aderMedia =
    logadosArr.length > 0
      ? Math.round(
          (logadosArr.reduce((s, a) => s + a.aderencia, 0) / logadosArr.length) * 10,
        ) / 10
      : 0;
  const cards: TorreCards = {
    programados: agents.length,
    logados: logadosArr.length,
    sinLogin: agents.filter((a) => a.sinLogin).length,
    enPausa: agents.filter((a) => a.statusCat === "pausa").length,
    disponibles: agents.filter((a) => a.statusCat === "disponible").length,
    conectados: conectadosArr.length,
    foraEscala: agents.filter((a) => a.foraEscalaMin > ALERTA_MIN).length,
    campanaDivergente: agents.filter((a) => a.campanaDivergMin > ALERTA_MIN).length,
    alertasCriticas: agents.filter((a) => a.severidad === "Crítico").length,
    aderenciaMedia: aderMedia,
  };

  // ---- distribución de estado actual ----
  const statusDist: StatusSlice[] = STATUS_LABELS.map(({ key, label }) => {
    const value = agents.filter((a) => a.statusActual === key).length;
    const cat: StatusSlice["cat"] =
      key === "Sin Login"
        ? "sinLogin"
        : key === "Desconectado"
          ? "desconectado"
          : key === "Disponible"
            ? "disponible"
            : esProductivo(key)
              ? "conectado"
              : "improductivo";
    return { key, label, value, cat };
  }).filter((s) => s.value > 0);

  // ---- adherencia por supervisor ----
  const supMap = new Map<string, AgentOps[]>();
  for (const a of agents) {
    if (!supMap.has(a.supervisor)) supMap.set(a.supervisor, []);
    supMap.get(a.supervisor)!.push(a);
  }
  const bySupervisor: SupervisorAgg[] = [...supMap.entries()]
    .map(([supervisor, list]) => {
      const log = list.filter((a) => !a.sinLogin);
      return {
        supervisor,
        aderencia:
          log.length > 0
            ? Math.round((log.reduce((s, a) => s + a.aderencia, 0) / log.length) * 10) / 10
            : 0,
        agentes: list.length,
        alertas: list.filter(
          (a) => a.severidad === "Crítico" || a.severidad === "Alto",
        ).length,
      };
    })
    .sort((a, b) => a.aderencia - b.aderencia);

  // ---- adherencia por campaña (programada) ----
  const campMap = new Map<string, AgentOps[]>();
  for (const a of agents) {
    if (!campMap.has(a.campanaProg)) campMap.set(a.campanaProg, []);
    campMap.get(a.campanaProg)!.push(a);
  }
  const byCampaign: CampaignAgg[] = [...campMap.entries()]
    .map(([campana, list]) => {
      const log = list.filter((a) => !a.sinLogin);
      return {
        campana,
        aderencia:
          log.length > 0
            ? Math.round((log.reduce((s, a) => s + a.aderencia, 0) / log.length) * 10) / 10
            : 0,
        agentes: list.length,
      };
    })
    .sort((a, b) => b.aderencia - a.aderencia);

  // ---- evolución de estado por horario (slots 30 min hasta el corte) ----
  const evolution: EvolutionPoint[] = [];
  for (let i = 0; i < 32; i++) {
    const slotMin = DAY_START + i * 30;
    if (slotMin > nowMin) break;
    const mid = slotMin + 15;
    let productivos = 0;
    let pausa = 0;
    let sinActividad = 0;
    for (const a of agents) {
      const ev = a.events.find((e) => e._iniMin <= mid && mid < e._finMin);
      if (!ev) sinActividad++;
      else if (esProductivo(ev.estadoagente)) productivos++;
      else pausa++;
    }
    evolution.push({ slot: i, label: hhmm(slotMin), productivos, pausa, sinActividad });
  }

  // ---- ranking de desvíos ----
  const ranking = [...agents]
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);

  return {
    fecha: dateStr,
    nowMin,
    isToday,
    agents,
    cards,
    statusDist,
    bySupervisor,
    byCampaign,
    evolution,
    ranking,
  };
}

// ---------------------------------------------------------------------------
// Selectores de drill-down (origen de cada métrica) — operan sobre el snapshot
// ---------------------------------------------------------------------------

export function drillSinLogin(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => a.sinLogin);
}
export function drillEnPausa(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => a.statusCat === "pausa");
}
export function drillCampanaDivergente(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => a.campanaDivergMin > ALERTA_MIN);
}
export function drillDisponibles(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => a.statusCat === "disponible");
}
export function drillConectados(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter(
    (a) => a.statusCat === "disponible" || a.statusCat === "conectado",
  );
}
export function drillLogados(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => !a.sinLogin);
}
export function drillProgramados(snap: TorreSnapshot): AgentOps[] {
  return snap.agents;
}
export function drillForaEscala(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => a.foraEscalaMin > ALERTA_MIN);
}
export function drillAlertasCriticas(snap: TorreSnapshot): AgentOps[] {
  return snap.agents.filter((a) => a.severidad === "Crítico");
}
export function drillBySupervisor(snap: TorreSnapshot, supervisor: string): AgentOps[] {
  return snap.agents.filter((a) => a.supervisor === supervisor);
}
export function drillByCampaign(snap: TorreSnapshot, campana: string): AgentOps[] {
  return snap.agents.filter((a) => a.campanaProg === campana);
}
/** Registros (tab_estado_agente) que originan un estado actual — con id y horarios. */
export function drillByStatus(snap: TorreSnapshot, statusKey: string): EstadoEvent[] {
  const out: EstadoEvent[] = [];
  for (const a of snap.agents) {
    if (a.statusActual !== statusKey) continue;
    const cur =
      a.events.find((e) => e._iniMin <= snap.nowMin && snap.nowMin < e._finMin) ??
      a.events[a.events.length - 1];
    if (cur) out.push(cur);
  }
  return out;
}
