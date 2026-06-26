import type { Severidad } from "@/lib/torre";

/** Tono visual por severidad, usando los tokens de tema del proyecto. */
export const SEV_TONE: Record<
  Severidad,
  { text: string; dot: string; ring: string; chip: string }
> = {
  Crítico: { text: "text-danger", dot: "bg-danger", ring: "border-danger/50", chip: "bg-danger/15 text-danger" },
  Alto: { text: "text-warning", dot: "bg-warning", ring: "border-warning/45", chip: "bg-warning/15 text-warning" },
  Medio: { text: "text-accent", dot: "bg-accent", ring: "border-accent/45", chip: "bg-accent/15 text-accent" },
  Bajo: { text: "text-success", dot: "bg-success", ring: "border-success/40", chip: "bg-success/15 text-success" },
};

/** Tono por categoría de estado actual (para donut / badges). */
export const CAT_TONE: Record<string, string> = {
  disponible: "text-success",
  conectado: "text-primary",
  pausa: "text-warning",
  improductivo: "text-warning",
  sinLogin: "text-danger",
  desconectado: "text-muted",
};

export const fMin = (n: number) => `${Math.round(n)} min`;
