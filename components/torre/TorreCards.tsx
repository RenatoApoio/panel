"use client";

import type { TorreCards as Cards } from "@/lib/torre";
import { fInt, fPct } from "@/lib/format";
import type { DrillRequest } from "./DrillContent";

type Tone = "neutral" | "success" | "primary" | "warning" | "danger";
const TONE: Record<Tone, { ring: string; value: string }> = {
  neutral: { ring: "border-border", value: "text-text" },
  success: { ring: "border-success/40", value: "text-success" },
  primary: { ring: "border-primary/40", value: "text-primary" },
  warning: { ring: "border-warning/45", value: "text-warning" },
  danger: { ring: "border-danger/50", value: "text-danger" },
};

export function TorreCards({
  cards,
  onDrill,
}: {
  cards: Cards;
  onDrill: (req: DrillRequest) => void;
}) {
  const items: {
    kind: string;
    label: string;
    text: string;
    tone: Tone;
    hint: string;
  }[] = [
    { kind: "programados", label: "Programados", text: fInt(cards.programados), tone: "neutral", hint: "agentes en escala" },
    { kind: "logados", label: "Logados", text: fInt(cards.logados), tone: "success", hint: "con login hoy" },
    { kind: "sinLogin", label: "Sin login", text: fInt(cards.sinLogin), tone: cards.sinLogin > 0 ? "danger" : "neutral", hint: "programados sin registro" },
    { kind: "enPausa", label: "En pausa", text: fInt(cards.enPausa), tone: "warning", hint: "en pausa ahora" },
    { kind: "disponibles", label: "Disponibles", text: fInt(cards.disponibles), tone: "success", hint: "disponibles ahora" },
    { kind: "foraEscala", label: "Fuera de escala", text: fInt(cards.foraEscala), tone: cards.foraEscala > 0 ? "danger" : "neutral", hint: "logado fuera del turno" },
    { kind: "campanaDivergente", label: "Campaña divergente", text: fInt(cards.campanaDivergente), tone: cards.campanaDivergente > 0 ? "warning" : "neutral", hint: "campaña real ≠ programada" },
    { kind: "alertasCriticas", label: "Alertas críticas", text: fInt(cards.alertasCriticas), tone: cards.alertasCriticas > 0 ? "danger" : "neutral", hint: "agentes en estado crítico" },
    {
      kind: "logados",
      label: "Aderencia media",
      text: fPct(cards.aderenciaMedia),
      tone: cards.aderenciaMedia >= 85 ? "success" : cards.aderenciaMedia >= 70 ? "warning" : "danger",
      hint: "productivos / programados",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((it, i) => {
        const t = TONE[it.tone];
        return (
          <button
            key={i}
            onClick={() =>
              onDrill({ kind: it.kind, title: it.label, subtitle: it.hint })
            }
            className={`animate-rise flex flex-col gap-1 rounded-xl border bg-surface px-3.5 py-2.5 text-left shadow-card transition hover:shadow-md ${t.ring}`}
          >
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted">
              {it.label}
            </span>
            <span className={`tnum font-display text-[1.5rem] font-bold leading-none ${t.value}`}>
              {it.text}
            </span>
            <span className="truncate text-[0.64rem] text-muted">{it.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
