"use client";

import { useEffect, useRef, useState } from "react";

interface Opt {
  value: string;
  label: string;
}

/** Dropdown con checkboxes. selected=[] significa "Todos". */
export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  allLabel = "Todos",
}: {
  label: string;
  options: Opt[];
  selected: string[];
  onChange: (v: string[]) => void;
  allLabel?: string;
}) {
  const [open, setOpen] = useState(false);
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
  const toggle = (v: string) => {
    const next = new Set(sel);
    next.has(v) ? next.delete(v) : next.add(v);
    onChange([...next]);
  };

  const summary =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? options.find((o) => o.value === selected[0])?.label ?? selected[0]
        : `${selected.length} seleccionados`;

  return (
    <label className="group relative flex min-w-0 flex-col gap-1" ref={ref}>
      <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
        {label}
      </span>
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
        <div className="absolute top-full z-30 mt-1 max-h-64 w-full min-w-[12rem] overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-card">
          <button
            type="button"
            onClick={() => onChange([])}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition hover:bg-surface-2 ${selected.length === 0 ? "font-semibold text-primary" : "text-muted"}`}
          >
            <span className="grid h-4 w-4 place-items-center rounded border border-border">
              {selected.length === 0 && <span className="h-2 w-2 rounded-sm bg-primary" />}
            </span>
            {allLabel}
          </button>
          {options.map((o) => {
            const on = sel.has(o.value);
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => toggle(o.value)}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-text transition hover:bg-surface-2"
              >
                <span className={`grid h-4 w-4 place-items-center rounded border ${on ? "border-primary bg-primary" : "border-border"}`}>
                  {on && (
                    <svg className="h-3 w-3 text-primary-fg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M5 10l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className="truncate">{o.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </label>
  );
}
