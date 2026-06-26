"use client";

import { useMemo, useState } from "react";
import { useTorre } from "@/lib/torreFilters";
import { getTorreSnapshot, type AgentOps, type TorreScope } from "@/lib/torre";
import { Card } from "../ui/Card";
import { Drawer } from "../ui/Drawer";
import { TorreControls } from "./TorreControls";
import { TorreCards } from "./TorreCards";
import { StatusDonut } from "./StatusDonut";
import { AdherenceBySupervisor } from "./AdherenceBySupervisor";
import { AdherenceByCampaign } from "./AdherenceByCampaign";
import { StatusEvolution } from "./StatusEvolution";
import { DeviationRanking } from "./DeviationRanking";
import { AgentOperationalTable } from "./AgentOperationalTable";
import { DrillContent, type DrillRequest } from "./DrillContent";

/** Aplica los filtros "lente" (no recalculan totales, sólo recortan la tabla). */
function applyLente(
  agents: AgentOps[],
  status: string,
  severidad: string,
  soloAlertas: boolean,
): AgentOps[] {
  return agents.filter((a) => {
    if (status !== "ALL" && a.statusActual !== status) return false;
    if (severidad !== "ALL" && a.severidad !== severidad) return false;
    if (soloAlertas && (a.severidad === "Bajo" || a.alerta === "Sin desvíos")) return false;
    return true;
  });
}

export function TorreView() {
  const t = useTorre();
  const [drill, setDrill] = useState<DrillRequest | null>(null);

  const scope: TorreScope = {
    supervisor: t.supervisor,
    campana: t.campana,
    agente: t.agente,
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const snap = useMemo(
    () => getTorreSnapshot(t.dateStr, t.now, scope),
    [t.dateStr, t.now, t.supervisor, t.campana, t.agente],
  );

  const tableAgents = useMemo(
    () => applyLente(snap.agents, t.status, t.severidad, t.soloAlertas),
    [snap, t.status, t.severidad, t.soloAlertas],
  );

  const onDrill = (req: DrillRequest) => setDrill(req);

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* controles / filtros */}
      <div className="shrink-0 rounded-2xl border border-border bg-surface/70 p-3 shadow-card backdrop-blur">
        <TorreControls />
      </div>

      {/* cards */}
      <div className="shrink-0">
        <TorreCards cards={snap.cards} onDrill={onDrill} />
      </div>

      {/* tablero */}
      <div className="thin-scroll grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:auto-rows-[minmax(240px,auto)] lg:grid-cols-12 lg:overflow-y-auto lg:pr-1">
        <Card title="Estado actual de los agentes" subtitle="Clic en un estado para ver el origen" className="min-h-[260px] lg:col-span-3">
          <StatusDonut data={snap.statusDist} onDrill={onDrill} />
        </Card>

        <Card title="Aderencia por supervisor" subtitle="Clic en una barra para el detalle del equipo" className="min-h-[260px] lg:col-span-5">
          <AdherenceBySupervisor data={snap.bySupervisor} onDrill={onDrill} />
        </Card>

        <Card title="Evolución de estados" subtitle="Productivos vs pausa vs sin actividad" className="min-h-[260px] lg:col-span-4">
          <StatusEvolution data={snap.evolution} />
        </Card>

        <Card title="Aderencia por campaña" className="min-h-[260px] lg:col-span-4">
          <AdherenceByCampaign data={snap.byCampaign} onDrill={onDrill} />
        </Card>

        <Card title="Ranking de desvíos" subtitle="Mayores desvíos operacionales del día" className="min-h-[260px] lg:col-span-4">
          <DeviationRanking ranking={snap.ranking} onDrill={onDrill} />
        </Card>

        <Card
          title="Detalle operacional por agente"
          subtitle="Ordenable · búsqueda · clic en una fila para el detalle"
          className="min-h-[320px] lg:col-span-4"
        >
          <AgentOperationalTable agents={tableAgents} fecha={snap.fecha} onDrill={onDrill} />
        </Card>
      </div>

      {/* drill-down */}
      <Drawer
        open={drill !== null}
        title={drill?.title ?? ""}
        subtitle={drill?.subtitle}
        onClose={() => setDrill(null)}
      >
        {drill && <DrillContent snap={snap} req={drill} />}
      </Drawer>
    </div>
  );
}
