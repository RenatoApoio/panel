"use client";

import { useMemo, useState, type ReactNode } from "react";
import { downloadCsv } from "@/lib/csv";

export interface DrillColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  /** valor plano para ordenar y exportar */
  value: (row: T) => string | number;
  /** celda personalizada (colores, badges). Por defecto muestra value() */
  render?: (row: T) => ReactNode;
}

/**
 * Tabla genérica para el drill-down: ordenable por columna, búsqueda rápida y
 * exportación a CSV. Usada dentro del Drawer para todos los detalles.
 */
export function DrillTable<T>({
  columns,
  rows,
  csvName,
  search,
  onRowClick,
  empty = "Sin registros para esta selección.",
}: {
  columns: DrillColumn<T>[];
  rows: T[];
  csvName: string;
  search?: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: string;
}) {
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term || !search) return rows;
    return rows.filter((r) => search(r).toLowerCase().includes(term));
  }, [rows, q, search]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;
    return [...filtered].sort((a, b) => {
      const va = col.value(a);
      const vb = col.value(b);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va).localeCompare(String(vb), "es") * dir;
    });
  }, [filtered, sortKey, dir, columns]);

  const toggleSort = (key: string) => {
    if (sortKey === key) setDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortKey(key);
      setDir(1);
    }
  };

  const exportCsv = () => {
    const exportCols = columns.map((c) => ({ key: c.header, header: c.header }));
    const exportRows = sorted.map((r) =>
      Object.fromEntries(columns.map((c) => [c.header, c.value(r)])),
    );
    downloadCsv(csvName, exportCols, exportRows);
  };

  const gridCols = columns.map(() => "minmax(0,1fr)").join(" ");

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex shrink-0 items-center gap-2">
        <div className="relative flex-1">
          <svg
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <circle cx="9" cy="9" r="6" />
            <path d="M14 14l3 3" strokeLinecap="round" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar…"
            className="w-full rounded-lg border border-border bg-surface-2 py-1.5 pl-8 pr-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <span className="tnum shrink-0 text-[0.7rem] text-muted">{sorted.length} reg.</span>
        <button
          onClick={exportCsv}
          title="Exportar CSV"
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-[0.72rem] font-semibold text-muted transition hover:text-text"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M10 3v9m0 0l-3-3m3 3l3-3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 15h12" strokeLinecap="round" />
          </svg>
          CSV
        </button>
      </div>

      {sorted.length === 0 ? (
        <p className="grid flex-1 place-items-center text-sm text-muted">{empty}</p>
      ) : (
        <div className="thin-scroll min-h-0 flex-1 overflow-auto">
          <div
            className="grid gap-2 border-b border-border pb-1.5 text-[0.6rem] font-semibold uppercase tracking-wider text-muted"
            style={{ gridTemplateColumns: gridCols }}
          >
            {columns.map((c) => (
              <button
                key={c.key}
                onClick={() => toggleSort(c.key)}
                className={`flex items-center gap-1 hover:text-text ${
                  c.align === "right" ? "justify-end" : ""
                }`}
              >
                {c.header}
                {sortKey === c.key && <span>{dir === 1 ? "▲" : "▼"}</span>}
              </button>
            ))}
          </div>
          {sorted.map((r, i) => {
            const cells = columns.map((c) => (
              <span
                key={c.key}
                className={`tnum truncate ${c.align === "right" ? "text-right" : ""}`}
              >
                {c.render ? c.render(r) : c.value(r)}
              </span>
            ));
            return onRowClick ? (
              <button
                key={i}
                onClick={() => onRowClick(r)}
                className="grid w-full gap-2 border-b border-border/50 py-1.5 text-left text-[0.76rem] text-text transition hover:bg-surface-2"
                style={{ gridTemplateColumns: gridCols }}
              >
                {cells}
              </button>
            ) : (
              <div
                key={i}
                className="grid gap-2 border-b border-border/50 py-1.5 text-[0.76rem] text-text"
                style={{ gridTemplateColumns: gridCols }}
              >
                {cells}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
