"use client";

import type { ReactNode } from "react";

interface Row {
  label: string;
  value: ReactNode;
  color?: string;
}

export function TooltipBox({
  title,
  rows,
}: {
  title?: string;
  rows: Row[];
}) {
  return (
    <div className="rounded-lg border border-border bg-surface/95 px-3 py-2 text-xs shadow-card backdrop-blur">
      {title && (
        <div className="mb-1 font-display text-[0.72rem] font-semibold text-text">
          {title}
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              {r.color && (
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: r.color }}
                />
              )}
              {r.label}
            </span>
            <span className="tnum font-semibold text-text">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
