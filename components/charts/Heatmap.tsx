"use client";

import { useState } from "react";
import { useFilters } from "@/lib/filters";
import { getHeat, WEEKDAYS } from "@/lib/data";
import { fInt, fPct } from "@/lib/format";

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 6..21

export function Heatmap() {
  const { filters } = useFilters();
  const cells = getHeat(filters);
  const max = Math.max(1, ...cells.map((c) => c.recibidas));
  const [hover, setHover] = useState<{
    d: number;
    h: number;
    rec: number;
    at: number;
  } | null>(null);

  const get = (d: number, h: number) =>
    cells.find((c) => c.weekday === d && c.hour === h);

  return (
    <div className="relative flex h-full flex-col">
      {/* hour header */}
      <div
        className="grid items-center"
        style={{ gridTemplateColumns: `36px repeat(16, 1fr)` }}
      >
        <div />
        {HOURS.map((h) => (
          <div key={h} className="text-center text-[0.6rem] text-muted">
            {h % 2 === 0 ? `${String(h).padStart(2, "0")}h` : ""}
          </div>
        ))}
      </div>

      {/* rows */}
      <div className="mt-1 flex flex-1 flex-col gap-1">
        {WEEKDAYS.map((wd, d) => (
          <div
            key={wd}
            className="grid flex-1 items-stretch gap-1"
            style={{ gridTemplateColumns: `36px repeat(16, 1fr)` }}
          >
            <div className="flex items-center text-[0.66rem] font-semibold text-muted">
              {wd}
            </div>
            {HOURS.map((h) => {
              const cell = get(d, h);
              const ratio = cell ? cell.recibidas / max : 0;
              const intensity = 10 + Math.round(ratio * 85);
              const lowSla = cell && cell.atencionPct < 75;
              return (
                <div
                  key={h}
                  onMouseEnter={() =>
                    cell &&
                    setHover({
                      d,
                      h,
                      rec: cell.recibidas,
                      at: cell.atencionPct,
                    })
                  }
                  onMouseLeave={() => setHover(null)}
                  className="rounded-[5px] ring-inset transition hover:ring-2 hover:ring-accent"
                  style={{
                    backgroundColor: `color-mix(in srgb, rgb(var(--c-primary)) ${intensity}%, rgb(var(--c-surface-2)))`,
                    boxShadow: lowSla
                      ? "inset 0 0 0 1.5px rgb(var(--c-danger) / 0.7)"
                      : undefined,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* legend */}
      <div className="mt-2 flex items-center justify-between text-[0.64rem] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px] ring-1 ring-inset ring-danger" />
          % Atención &lt; 75
        </span>
        <span className="flex items-center gap-1.5">
          Menos
          <span className="flex gap-0.5">
            {[15, 40, 65, 90].map((p) => (
              <span
                key={p}
                className="inline-block h-2.5 w-3 rounded-[2px]"
                style={{
                  backgroundColor: `color-mix(in srgb, rgb(var(--c-primary)) ${p}%, rgb(var(--c-surface-2)))`,
                }}
              />
            ))}
          </span>
          Más volumen
        </span>
      </div>

      {hover && (
        <div className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 rounded-lg border border-border bg-surface/95 px-3 py-1.5 text-xs shadow-card backdrop-blur">
          <span className="font-display font-semibold text-text">
            {WEEKDAYS[hover.d]} · {String(hover.h).padStart(2, "0")}:00
          </span>
          <span className="tnum ml-3 text-muted">
            {fInt(hover.rec)} rec · {fPct(hover.at)} at.
          </span>
        </div>
      )}
    </div>
  );
}
