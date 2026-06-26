// Locale-aware formatting matching the existing dashboards (es-ES: 244.694 / 35,3 %).

const intFmt = new Intl.NumberFormat("es-ES");
const pctFmt = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const fInt = (n: number) => intFmt.format(Math.round(n));

export const fPct = (n: number) => `${pctFmt.format(n)} %`;

/** seconds -> "0:04:38" */
export const fHMS = (totalSec: number) => {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

/** compact "75 Mil" used in bar labels */
export const fMil = (n: number) => {
  if (n >= 1_000_000) return `${pctFmt.format(n / 1_000_000)} M`;
  if (n >= 1000) return `${Math.round(n / 1000)} Mil`;
  return fInt(n);
};
