"use client";

import type { ReactNode } from "react";
import {
  type AgentOps,
  type EstadoEvent,
  type TorreSnapshot,
  drillSinLogin,
  drillEnPausa,
  drillCampanaDivergente,
  drillDisponibles,
  drillConectados,
  drillLogados,
  drillProgramados,
  drillForaEscala,
  drillAlertasCriticas,
  drillBySupervisor,
  drillByCampaign,
  drillByStatus,
  limitePausa,
} from "@/lib/torre";
import { fInt, fPct } from "@/lib/format";
import { DrillColumn, DrillTable } from "./DrillTable";
import { SEV_TONE, CAT_TONE, fMin } from "./severity";

export interface DrillRequest {
  kind: string;
  param?: string;
  title: string;
  subtitle?: string;
}

const hm = (ts: string) => ts.slice(11, 16); // "YYYY-MM-DD HH:MM:SS" -> "HH:MM"

// ---- celdas reutilizables ----
const sevCell = (a: AgentOps) => (
  <span className={`rounded px-1.5 py-0.5 text-[0.62rem] font-bold ${SEV_TONE[a.severidad].chip}`}>
    {a.severidad}
  </span>
);
const estadoCell = (a: AgentOps) => (
  <span className={CAT_TONE[a.statusCat] ?? "text-text"}>{a.statusActual}</span>
);

// ---- columnas: lista compacta de agentes ----
export function resumenColumns(): DrillColumn<AgentOps>[] {
  return [
    { key: "nombre", header: "Analista", value: (a) => a.nombre },
    { key: "agente", header: "Usuario", value: (a) => a.agente },
    { key: "supervisor", header: "Supervisor", value: (a) => a.supervisor },
    { key: "campana", header: "Campaña", value: (a) => a.campanaProg },
    { key: "estado", header: "Estado", value: (a) => a.statusActual, render: estadoCell },
    {
      key: "aderencia",
      header: "Aderencia",
      align: "right",
      value: (a) => a.aderencia,
      render: (a) => fPct(a.aderencia),
    },
    { key: "severidad", header: "Sev.", align: "right", value: (a) => a.severidad, render: sevCell },
  ];
}

// ---- columnas: detalle completo (supervisor / campaña) ----
function fullColumns(): DrillColumn<AgentOps>[] {
  return [
    { key: "nombre", header: "Analista", value: (a) => a.nombre },
    { key: "agente", header: "Usuario", value: (a) => a.agente },
    { key: "campana", header: "Campaña", value: (a) => a.campanaProg },
    { key: "entrada", header: "Entrada prog.", value: (a) => a.entradaProg },
    { key: "salida", header: "Salida prog.", value: (a) => a.salidaProg },
    { key: "login", header: "1er login", value: (a) => a.primerLogin ?? "—" },
    { key: "ultimo", header: "Último estado", value: (a) => a.statusActual, render: estadoCell },
    { key: "mprog", header: "Min prog.", align: "right", value: (a) => a.minProgramados },
    { key: "mlog", header: "Min log.", align: "right", value: (a) => a.minLogados },
    { key: "mprod", header: "Min prod.", align: "right", value: (a) => a.minProductivos },
    { key: "mimprod", header: "Min improd.", align: "right", value: (a) => a.minImproductivos },
    {
      key: "aderencia",
      header: "Aderencia",
      align: "right",
      value: (a) => a.aderencia,
      render: (a) => fPct(a.aderencia),
    },
    { key: "alerta", header: "Alerta", value: (a) => a.alerta, render: (a) => (
      <span className={SEV_TONE[a.severidad].text}>{a.alerta}</span>
    ) },
  ];
}

export const agentSearch = (a: AgentOps) =>
  `${a.nombre} ${a.agente} ${a.supervisor} ${a.campanaProg} ${a.statusActual} ${a.alerta}`;

// ---- render principal ----
export function DrillContent({ snap, req }: { snap: TorreSnapshot; req: DrillRequest }) {
  const { kind, param } = req;

  // estado actual -> registros de origen (tab_estado_agente con id y horarios)
  if (kind === "status" && param) {
    const events = drillByStatus(snap, param);
    const cols: DrillColumn<EstadoEvent>[] = [
      { key: "id", header: "id", value: (e) => e.id },
      { key: "agente", header: "Agente", value: (e) => e.agente },
      { key: "estado", header: "Estado", value: (e) => e.estadoagente },
      { key: "campana", header: "Campaña", value: (e) => e.campana },
      { key: "ini", header: "Inicio", value: (e) => hm(e.fechainicio) },
      { key: "fin", header: "Fin", value: (e) => hm(e.fechafin) },
      { key: "prog", header: "Prog", align: "right", value: (e) => e.Prog },
    ];
    return (
      <DrillTable
        columns={cols}
        rows={events}
        csvName={`torre_status_${param}_${snap.fecha}`}
        search={(e) => `${e.agente} ${e.estadoagente} ${e.campana} ${e.id}`}
      />
    );
  }

  // agentes actualmente en pausa (origen con inicio / tiempo / regla)
  if (kind === "enPausa") {
    const rows = drillEnPausa(snap).map((a) => {
      const cur =
        a.events.find((e) => e._iniMin <= snap.nowMin && snap.nowMin < e._finMin) ??
        a.events[a.events.length - 1];
      const limite = cur ? limitePausa(cur.estadoagente) : 0;
      const enPausa = cur ? snap.nowMin - cur._iniMin : 0;
      const fuera = enPausa > limite + 5;
      return { a, cur, limite, enPausa, fuera };
    });
    type Row = (typeof rows)[number];
    const cols: DrillColumn<Row>[] = [
      { key: "nombre", header: "Analista", value: (r) => r.a.nombre },
      { key: "agente", header: "Usuario", value: (r) => r.a.agente },
      { key: "campana", header: "Campaña", value: (r) => r.cur?.campana ?? r.a.campanaReal },
      { key: "estado", header: "Pausa", value: (r) => r.cur?.estadoagente ?? "—" },
      { key: "inicio", header: "Inicio", value: (r) => (r.cur ? hm(r.cur.fechainicio) : "—") },
      { key: "en", header: "En pausa", align: "right", value: (r) => r.enPausa, render: (r) => fMin(r.enPausa) },
      { key: "lim", header: "Límite", align: "right", value: (r) => r.limite, render: (r) => fMin(r.limite) },
      {
        key: "regla",
        header: "Regla",
        align: "right",
        value: (r) => (r.fuera ? "Fuera" : "Dentro"),
        render: (r) => (
          <span className={r.fuera ? "text-danger font-semibold" : "text-success"}>
            {r.fuera ? "Fuera" : "Dentro"}
          </span>
        ),
      },
    ];
    return (
      <DrillTable
        columns={cols}
        rows={rows}
        csvName={`torre_en_pausa_${snap.fecha}`}
        search={(r) => `${r.a.nombre} ${r.a.agente} ${r.cur?.estadoagente ?? ""}`}
      />
    );
  }

  // campaña divergente (programada vs real)
  if (kind === "campanaDivergente") {
    const rows = drillCampanaDivergente(snap);
    const cols: DrillColumn<AgentOps>[] = [
      { key: "nombre", header: "Analista", value: (a) => a.nombre },
      { key: "agente", header: "Usuario", value: (a) => a.agente },
      { key: "supervisor", header: "Supervisor", value: (a) => a.supervisor },
      { key: "prog", header: "Campaña prog.", value: (a) => a.campanaProg },
      {
        key: "real",
        header: "Campaña real",
        value: (a) => a.campanaReal,
        render: (a) => <span className="text-danger font-semibold">{a.campanaReal}</span>,
      },
      { key: "min", header: "Min diverg.", align: "right", value: (a) => a.campanaDivergMin, render: (a) => fMin(a.campanaDivergMin) },
      { key: "entrada", header: "Entrada", value: (a) => a.entradaProg },
    ];
    return (
      <DrillTable columns={cols} rows={rows} csvName={`torre_campana_divergente_${snap.fecha}`} search={agentSearch} />
    );
  }

  // detalle de un agente (timeline de estados)
  if (kind === "agent" && param) {
    const a = snap.agents.find((x) => x.agente === param);
    if (!a) return <p className="text-sm text-muted">Agente no encontrado.</p>;
    const cols: DrillColumn<EstadoEvent>[] = [
      { key: "id", header: "id", value: (e) => e.id },
      { key: "estado", header: "Estado", value: (e) => e.estadoagente },
      { key: "campana", header: "Campaña", value: (e) => e.campana },
      { key: "ini", header: "Inicio", value: (e) => hm(e.fechainicio) },
      { key: "fin", header: "Fin", value: (e) => hm(e.fechafin) },
      { key: "dur", header: "Dur.", align: "right", value: (e) => e._finMin - e._iniMin, render: (e) => fMin(e._finMin - e._iniMin) },
    ];
    return (
      <div className="flex h-full flex-col gap-3">
        <AgentSummary a={a} />
        <div className="min-h-0 flex-1">
          <DrillTable
            columns={cols}
            rows={a.events}
            csvName={`torre_agente_${a.agente}_${snap.fecha}`}
            search={(e) => `${e.estadoagente} ${e.campana} ${e.id}`}
            empty="Sin registros en el Inconcert para este agente."
          />
        </div>
      </div>
    );
  }

  // ---- listas de agentes (cards / supervisor / campaña / ranking) ----
  let rows: AgentOps[];
  let full = false;
  switch (kind) {
    case "programados": rows = drillProgramados(snap); break;
    case "logados": rows = drillLogados(snap); break;
    case "sinLogin": rows = drillSinLogin(snap); break;
    case "disponibles": rows = drillDisponibles(snap); break;
    case "conectados": rows = drillConectados(snap); break;
    case "foraEscala": rows = drillForaEscala(snap); break;
    case "alertasCriticas": rows = drillAlertasCriticas(snap); break;
    case "ranking": rows = snap.ranking; break;
    case "supervisor": rows = drillBySupervisor(snap, param!); full = true; break;
    case "campana": rows = drillByCampaign(snap, param!); full = true; break;
    default: rows = snap.agents;
  }
  const cols = full ? fullColumns() : resumenColumns();
  return (
    <DrillTable columns={cols} rows={rows} csvName={`torre_${kind}_${snap.fecha}`} search={agentSearch} />
  );
}

function AgentSummary({ a }: { a: AgentOps }) {
  const item = (label: string, value: ReactNode) => (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-surface-2 px-3 py-2">
      <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-muted">{label}</span>
      <span className="tnum text-sm font-semibold text-text">{value}</span>
    </div>
  );
  return (
    <div className="shrink-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="font-display text-sm font-bold text-text">{a.nombre}</p>
          <p className="text-[0.72rem] text-muted">
            {a.agente} · {a.supervisor} · {a.campanaProg}
          </p>
        </div>
        <span className={`rounded px-2 py-1 text-[0.66rem] font-bold ${SEV_TONE[a.severidad].chip}`}>
          {a.severidad}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {item("Entrada / Salida", `${a.entradaProg}–${a.salidaProg}`)}
        {item("1er login", a.primerLogin ?? "—")}
        {item("Estado actual", a.statusActual)}
        {item("Aderencia", fPct(a.aderencia))}
        {item("Min prog.", fInt(a.minProgramados))}
        {item("Min logados", fInt(a.minLogados))}
        {item("Min productivos", fInt(a.minProductivos))}
        {item("Min improd.", fInt(a.minImproductivos))}
      </div>
      {a.desvios.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          {a.desvios.map((d, i) => (
            <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5 text-[0.74rem]">
              <span className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${SEV_TONE[d.severidad].dot}`} />
                <span className="font-semibold text-text">{d.tipo}</span>
                <span className="text-muted">{d.detalle}</span>
              </span>
              <span className={`tnum font-semibold ${SEV_TONE[d.severidad].text}`}>{fMin(d.minutos)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
