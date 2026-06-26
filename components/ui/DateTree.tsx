"use client";

import { useEffect, useRef, useState } from "react";
import type { DateTreeNode } from "@/lib/data";

function Box({ on }: { on: boolean }) {
  return (
    <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${on ? "border-primary bg-primary" : "border-border"}`}>
      {on && (
        <svg className="h-3 w-3 text-primary-fg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M5 10l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

function Caret({ open, onClick, hidden }: { open: boolean; onClick: () => void; hidden?: boolean }) {
  if (hidden) return <span className="w-4 shrink-0" />;
  return (
    <button type="button" onClick={onClick} className="grid h-4 w-4 shrink-0 place-items-center text-muted hover:text-text">
      <svg className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M8 5l4 5-4 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** Filtro de fechas en árbol Año → Mes → Día. selected=[] = "todo".
 *  Cada nodo marca/desmarca su propio token; el filtro es la unión (OR). */
export function DateTree({
  label,
  tree,
  selected,
  onChange,
}: {
  label: string;
  tree: DateTreeNode[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLLabelElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const sel = new Set(selected);
  const toggle = (k: string) => {
    const next = new Set(sel);
    next.has(k) ? next.delete(k) : next.add(k);
    onChange([...next]);
  };
  const toggleExp = (k: string) =>
    setExpanded((s) => {
      const n = new Set(s);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });

  const summary =
    selected.length === 0
      ? "Todo el período"
      : selected.length === 1
        ? selected[0]
        : `${selected.length} períodos`;

  return (
    <label className="group relative flex min-w-0 flex-col gap-1" ref={ref}>
      <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">{label}</span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface-2 py-1.5 pl-3 pr-2.5 text-sm font-medium text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
      >
        <span className="truncate">{summary}</span>
        <svg className="h-4 w-4 shrink-0 text-muted" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full z-30 mt-1 max-h-72 w-full min-w-[14rem] overflow-y-auto rounded-lg border border-border bg-surface p-1 text-sm shadow-card">
          <button
            type="button"
            onClick={() => onChange([])}
            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-surface-2 ${selected.length === 0 ? "font-semibold text-primary" : "text-muted"}`}
          >
            <Box on={selected.length === 0} />
            Todo el período
          </button>
          {tree.map((y) => (
            <div key={y.key}>
              <div className="flex items-center gap-1.5 rounded-md px-1 py-1 hover:bg-surface-2">
                <Caret open={expanded.has(y.key)} onClick={() => toggleExp(y.key)} />
                <button type="button" onClick={() => toggle(y.key)} className="flex flex-1 items-center gap-2 text-left font-semibold text-text">
                  <Box on={sel.has(y.key)} />
                  {y.label}
                </button>
              </div>
              {expanded.has(y.key) &&
                y.months.map((m) => (
                  <div key={m.key}>
                    <div className="flex items-center gap-1.5 rounded-md py-1 pl-5 pr-1 hover:bg-surface-2">
                      <Caret open={expanded.has(m.key)} onClick={() => toggleExp(m.key)} hidden={m.days.length === 0} />
                      <button type="button" onClick={() => toggle(m.key)} className="flex flex-1 items-center gap-2 text-left text-text">
                        <Box on={sel.has(m.key)} />
                        {m.label}
                      </button>
                    </div>
                    {expanded.has(m.key) && (
                      <div className="grid grid-cols-6 gap-1 py-1 pl-10 pr-1">
                        {m.days.map((d) => (
                          <button
                            key={d.key}
                            type="button"
                            onClick={() => toggle(d.key)}
                            title={d.key}
                            className={`grid h-7 place-items-center rounded-md border text-xs transition ${sel.has(d.key) ? "border-primary bg-primary text-primary-fg" : "border-border text-muted hover:text-text"}`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </label>
  );
}
