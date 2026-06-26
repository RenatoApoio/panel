"use client";

import type { AgentOps } from "@/lib/torre";
import { DrillTable } from "./DrillTable";
import { resumenColumns, agentSearch, type DrillRequest } from "./DrillContent";

/**
 * Tabla operacional por agente (vista principal). Ordenable, con búsqueda y
 * export. Clic en una fila abre el detalle del agente en el drawer.
 */
export function AgentOperationalTable({
  agents,
  fecha,
  onDrill,
}: {
  agents: AgentOps[];
  fecha: string;
  onDrill: (req: DrillRequest) => void;
}) {
  return (
    <DrillTable
      columns={resumenColumns()}
      rows={agents}
      csvName={`torre_agentes_${fecha}`}
      search={agentSearch}
      onRowClick={(a) =>
        onDrill({
          kind: "agent",
          param: a.agente,
          title: `${a.nombre}`,
          subtitle: `Origen de estados · ${a.agente}`,
        })
      }
      empty="Ningún agente coincide con los filtros aplicados."
    />
  );
}
