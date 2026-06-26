"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Filters } from "./types";
import { SNAP, API } from "./snapshot";

interface FiltersCtx {
  filters: Filters;
  setPeriods: (p: string[]) => void;
  setService: (s: string) => void;
  setCampaigns: (c: string[]) => void;
  loading: boolean;
  metaReady: boolean;
  empty: boolean;
  version: number;
}

const Ctx = createContext<FiltersCtx | null>(null);

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<Filters>({
    periods: [], // [] = todo
    serviceId: "ALL",
    campaignIds: [],
  });
  const [loading, setLoading] = useState(true);
  const [metaReady, setMetaReady] = useState(false);
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);

  // load meta once
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API}/meta`, { cache: "no-store" });
        const meta = await res.json();
        if (!alive) return;
        SNAP.meta = meta;
        setMetaReady(true);
        bump();
      } catch {
        if (alive) setMetaReady(true);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // fetch aggregates whenever filters change
  const reqId = useRef(0);
  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    const qs = new URLSearchParams({
      periodos: filters.periods.join(","),
      servicio: filters.serviceId,
      campanas: filters.campaignIds.join(","),
    });
    fetch(`${API}/aggregates?${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((agg) => {
        if (id !== reqId.current) return; // stale
        SNAP.agg = agg;
        setLoading(false);
        bump();
      })
      .catch(() => {
        if (id === reqId.current) {
          SNAP.agg = null;
          setLoading(false);
          bump();
        }
      });
  }, [filters.periods, filters.serviceId, filters.campaignIds]);

  const empty = !loading && !!SNAP.agg && (SNAP.agg.kpis?.recibidas ?? 0) === 0;

  const api = useMemo<FiltersCtx>(
    () => ({
      filters,
      setPeriods: (periods) => setFilters((f) => ({ ...f, periods })),
      // cambiar de cliente limpia las campañas (pertenecen al cliente)
      setService: (serviceId) => setFilters((f) => ({ ...f, serviceId, campaignIds: [] })),
      setCampaigns: (campaignIds) => setFilters((f) => ({ ...f, campaignIds })),
      loading,
      metaReady,
      empty,
      version,
    }),
    [filters, loading, metaReady, empty, version],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useFilters() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFilters must be used within FiltersProvider");
  return ctx;
}
