// Client-side cache filled by the providers from the /panel/api/* endpoints.
// The (thin) selectors in data.ts / daily.ts read from here; components re-render
// when the providers bump their context version.

import type { AggPayload, DayPayload, MetaPayload } from "./types";

export const SNAP: {
  meta: MetaPayload | null;
  agg: AggPayload | null;
  day: DayPayload | null;
} = { meta: null, agg: null, day: null };

export const API = "/panel/api";
