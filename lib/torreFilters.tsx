"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { todayStr } from "./torre";
import type { Severidad } from "./torre";

// Filtro "scope" (recalcula KPIs/gráficos) vs filtro "lente" (sólo afecta tabla/ranking).
export type StatusFilter = "ALL" | string;
export type SeveridadFilter = "ALL" | Severidad;

interface TorreCtx {
  dateStr: string;
  isToday: boolean;
  now: Date; // marca "ahora" + tick de auto-refresh
  lastUpdated: Date;
  // scope
  supervisor: string;
  campana: string;
  agente: string;
  // lente
  status: StatusFilter;
  severidad: SeveridadFilter;
  soloAlertas: boolean;
  busqueda: string;
  // setters
  setDate: (d: string) => void;
  setSupervisor: (v: string) => void;
  setCampana: (v: string) => void;
  setAgente: (v: string) => void;
  setStatus: (v: StatusFilter) => void;
  setSeveridad: (v: SeveridadFilter) => void;
  setSoloAlertas: (v: boolean) => void;
  setBusqueda: (v: string) => void;
  refresh: () => void;
}

const Ctx = createContext<TorreCtx | null>(null);

// Auto-refresh cada 2 min (delay medio del feed ~2 min).
const REFRESH_MS = 2 * 60 * 1000;

export function TorreProvider({ children }: { children: ReactNode }) {
  const [dateStr, setDateStr] = useState<string>(todayStr);
  const [now, setNow] = useState<Date>(() => new Date());
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());

  const [supervisor, setSupervisor] = useState("ALL");
  const [campana, setCampana] = useState("ALL");
  const [agente, setAgente] = useState("ALL");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [severidad, setSeveridad] = useState<SeveridadFilter>("ALL");
  const [soloAlertas, setSoloAlertas] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const isToday = dateStr === todayStr;

  // sólo tiene sentido auto-refrescar cuando se observa "hoy"
  useEffect(() => {
    if (!isToday) return;
    const id = setInterval(() => {
      setNow(new Date());
      setLastUpdated(new Date());
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [isToday]);

  const api = useMemo<TorreCtx>(
    () => ({
      dateStr,
      isToday,
      now,
      lastUpdated,
      supervisor,
      campana,
      agente,
      status,
      severidad,
      soloAlertas,
      busqueda,
      setDate: setDateStr,
      setSupervisor,
      setCampana,
      setAgente,
      setStatus,
      setSeveridad,
      setSoloAlertas,
      setBusqueda,
      refresh: () => {
        setNow(new Date());
        setLastUpdated(new Date());
      },
    }),
    [
      dateStr,
      isToday,
      now,
      lastUpdated,
      supervisor,
      campana,
      agente,
      status,
      severidad,
      soloAlertas,
      busqueda,
    ],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useTorre() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTorre must be used within TorreProvider");
  return ctx;
}
