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
import { todayStr } from "./daily";
import { SNAP, API } from "./snapshot";
import { useFilters } from "./filters";

interface DailyCtx {
  dateStr: string;
  weeks: number;
  agentId: string | "ALL";
  isToday: boolean;
  now: Date;
  lastUpdated: Date;
  loading: boolean;
  version: number;
  setDate: (d: string) => void;
  setWeeks: (w: number) => void;
  setAgent: (a: string) => void;
  refresh: () => void;
}

const Ctx = createContext<DailyCtx | null>(null);
const REFRESH_MS = 5 * 60 * 1000;

export function DailyProvider({ children }: { children: ReactNode }) {
  const { filters, metaReady } = useFilters();
  const [dateStr, setDateStr] = useState<string>(todayStr);
  const [weeks, setWeeks] = useState<number>(4);
  const [agentId, setAgent] = useState<string | "ALL">("ALL");
  const [now, setNow] = useState<Date>(() => new Date());
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [tick, setTick] = useState(0);
  const bump = () => setVersion((v) => v + 1);

  const isToday = dateStr === todayStr;

  // once meta is ready, jump to the latest date that actually has data
  const inited = useRef(false);
  useEffect(() => {
    if (metaReady && !inited.current) {
      inited.current = true;
      if (SNAP.meta?.maxDate) setDateStr(SNAP.meta.maxDate);
    }
  }, [metaReady]);

  // auto-refresh while watching "today"
  useEffect(() => {
    if (!isToday) return;
    const id = setInterval(() => {
      setNow(new Date());
      setTick((t) => t + 1);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [isToday]);

  // fetch day data on change
  const reqId = useRef(0);
  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    const qs = new URLSearchParams({
      date: dateStr,
      servicio: filters.serviceId,
      campana: filters.campaignIds.join(","),
      agent: agentId,
      weeks: String(weeks),
    });
    fetch(`${API}/day?${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((day) => {
        if (id !== reqId.current) return;
        SNAP.day = day;
        setLastUpdated(new Date());
        setLoading(false);
        bump();
      })
      .catch(() => {
        if (id === reqId.current) {
          SNAP.day = null;
          setLoading(false);
          bump();
        }
      });
  }, [dateStr, weeks, agentId, filters.serviceId, filters.campaignIds, tick]);

  const api = useMemo<DailyCtx>(
    () => ({
      dateStr,
      weeks,
      agentId,
      isToday,
      now,
      lastUpdated,
      loading,
      version,
      setDate: setDateStr,
      setWeeks,
      setAgent,
      refresh: () => {
        setNow(new Date());
        setTick((t) => t + 1);
      },
    }),
    [dateStr, weeks, agentId, isToday, now, lastUpdated, loading, version],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useDaily() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDaily must be used within DailyProvider");
  return ctx;
}
