// Exportación CSV en el cliente (sin dependencias). El proyecto no tenía un
// patrón de export previo; se mantiene mínimo y aislado.

/** Escapa un valor para CSV (comillas, separador y saltos de línea). */
function cell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Descarga `rows` como CSV. `columns` define el orden y encabezados.
 * Separador ";" y BOM para que Excel (es-ES) abra con acentos correctos.
 */
export function downloadCsv<T extends Record<string, unknown>>(
  filename: string,
  columns: { key: keyof T; header: string }[],
  rows: T[],
): void {
  const head = columns.map((c) => cell(c.header)).join(";");
  const body = rows
    .map((r) => columns.map((c) => cell(r[c.key])).join(";"))
    .join("\n");
  const csv = `﻿${head}\n${body}`;

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
