"use client";

import { useFilters } from "@/lib/filters";
import { useDaily } from "@/lib/dailyFilters";
import { agentsForFilters, todayStr, WEEKDAY_LABEL } from "@/lib/daily";
import { Select } from "../ui/Select";

const fmtTime = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function DayControls() {
  const { filters } = useFilters();
  const { dateStr, weeks, agentId, isToday, lastUpdated, setDate, setWeeks, setAgent, refresh } =
    useDaily();

  const agents = agentsForFilters(filters);
  const agentOpts = [
    { value: "ALL", label: "Toda la operación / equipo" },
    ...agents.map((a) => ({ value: a.id, label: a.name })),
  ];
  const wd = WEEKDAY_LABEL[new Date(`${dateStr}T00:00:00`).getDay()];

  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
      <label className="flex flex-col gap-1">
        <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
          Fecha
        </span>
        <input
          type="date"
          value={dateStr}
          max={todayStr}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm font-medium text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
      </label>

      <div className="flex flex-col gap-1">
        <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
          {wd}
        </span>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1">
          {[2, 4, 8].map((w) => (
            <button
              key={w}
              onClick={() => setWeeks(w)}
              title={`Comparar con las últimas ${w} mismas semanas`}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                weeks === w ? "bg-primary text-primary-fg" : "text-muted hover:text-text"
              }`}
            >
              {w}sem
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-[200px]">
        <Select label="Analista" value={agentId} options={agentOpts} onChange={setAgent} />
      </div>

      <div className="ml-auto flex items-center gap-2">
        {isToday && (
          <span className="flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-wider text-success">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            En vivo
          </span>
        )}
        <span className="text-[0.68rem] text-muted">
          Actualizado {fmtTime(lastUpdated)}
        </span>
        <button
          onClick={refresh}
          title="Actualizar"
          className="rounded-lg border border-border bg-surface-2 p-1.5 text-muted transition hover:text-text"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M15.5 5.5A6.5 6.5 0 1 0 17 10" strokeLinecap="round" />
            <path d="M16.5 3v3h-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
