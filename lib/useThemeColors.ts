"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

export interface ThemeColors {
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  primary: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  muted: string;
  text: string;
  surface: string;
  border: string;
  grid: string;
}

// Clean-claro fallbacks (used during SSR / first paint before vars resolve).
const FALLBACK: ThemeColors = {
  chart1: "rgb(13 78 96)",
  chart2: "rgb(44 160 185)",
  chart3: "rgb(222 116 58)",
  chart4: "rgb(21 148 86)",
  chart5: "rgb(138 99 173)",
  primary: "rgb(13 78 96)",
  accent: "rgb(222 116 58)",
  success: "rgb(21 148 86)",
  warning: "rgb(200 110 8)",
  danger: "rgb(205 44 44)",
  muted: "rgb(100 116 132)",
  text: "rgb(16 33 43)",
  surface: "rgb(255 255 255)",
  border: "rgb(225 232 240)",
  grid: "rgb(226 232 240)",
};

const read = (name: string, fallback: string) => {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return v ? `rgb(${v})` : fallback;
};

/** Resolves the active theme's CSS variables into rgb() strings for Recharts/SVG. */
export function useThemeColors(): ThemeColors {
  const { resolvedTheme, theme } = useTheme();
  const [colors, setColors] = useState<ThemeColors>(FALLBACK);

  useEffect(() => {
    const id = requestAnimationFrame(() =>
      setColors({
        chart1: read("--chart-1", FALLBACK.chart1),
        chart2: read("--chart-2", FALLBACK.chart2),
        chart3: read("--chart-3", FALLBACK.chart3),
        chart4: read("--chart-4", FALLBACK.chart4),
        chart5: read("--chart-5", FALLBACK.chart5),
        primary: read("--c-primary", FALLBACK.primary),
        accent: read("--c-accent", FALLBACK.accent),
        success: read("--c-success", FALLBACK.success),
        warning: read("--c-warning", FALLBACK.warning),
        danger: read("--c-danger", FALLBACK.danger),
        muted: read("--c-muted", FALLBACK.muted),
        text: read("--c-text", FALLBACK.text),
        surface: read("--c-surface", FALLBACK.surface),
        border: read("--c-border", FALLBACK.border),
        grid: read("--grid-line", FALLBACK.grid),
      }),
    );
    return () => cancelAnimationFrame(id);
  }, [resolvedTheme, theme]);

  return colors;
}
