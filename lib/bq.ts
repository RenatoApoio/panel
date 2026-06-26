import "server-only";
import { BigQuery } from "@google-cloud/bigquery";

// Auth strategy:
//  - DEV: the dev machine has GOOGLE_APPLICATION_CREDENTIALS pointing to an
//    unrelated Service Account (Agendanexo). Remove it so the client falls back
//    to the gcloud *user* ADC (renato.silva@skytel.com.br), which has read access.
//  - PROD: a dedicated read-only Service Account key will be provided via
//    GOOGLE_APPLICATION_CREDENTIALS — there we keep it.
if (process.env.NODE_ENV !== "production") {
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}

export const PROJECT_ID = process.env.BQ_PROJECT || "skytel-dwh-py-dev";
export const LOCATION = process.env.BQ_LOCATION || "southamerica-east1";
export const DATASET = process.env.BQ_DATASET || "py_dev_gold";

// Fonte multicanal atual (atualizada D-1). Substitui fct_rossi_inconcert_calls.
export const FACT_TABLE = `${PROJECT_ID}.${DATASET}.fct_inconcert_interactions`;
// Dimensão de campañas → cliente (client_code). Join: fact.campaign = dim.campaign_code.
export const DIM_CAMPAIGN = `${PROJECT_ID}.${DATASET}.dim_campaign`;

// Silver: trae el campo OFICIAL is_ghost (aún no existe en la gold; ya se solicitó
// su inclusión). Mientras tanto cruzamos por interaction_id. Es SCD2 → is_current.
export const DATASET_SILVER = process.env.BQ_DATASET_SILVER || "py_dev_silver";
export const SILVER_TABLE = `${PROJECT_ID}.${DATASET_SILVER}.stg_inconcert_interaction`;
export const SILVER_JOIN = `LEFT JOIN \`${SILVER_TABLE}\` s ON f.id = s.interaction_id AND s.is_current`;

// Escopo base do panel: SOLO llamadas entrantes que llegan a la cola (sin IVR
// puro, sin salientes) y EXCLUYENDO las FANTASMA (is_ghost oficial de la silver).
// Las fantasmas deben ignorarse. Cuando is_ghost se agregue a la gold, basta
// cambiar "s.is_ghost" por "f.is_ghost" y quitar el SILVER_JOIN.
export const BASE_SCOPE = "f.type = 'call' AND f.is_inbound AND NOT f.is_pure_ivr AND NOT IFNULL(s.is_ghost, FALSE)";

let _client: BigQuery | null = null;
function client(): BigQuery {
  if (!_client) _client = new BigQuery({ projectId: PROJECT_ID });
  return _client;
}

/** Run a parameterized query. Returns [] on any error (panel shows "sin datos"). */
export async function bqQuery<T = Record<string, unknown>>(
  query: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  try {
    const [rows] = await client().query({ query, params, location: LOCATION });
    return rows as T[];
  } catch (err) {
    console.error("[bq] query error:", (err as Error)?.message);
    return [];
  }
}

/** BigQuery returns INT64 as string/BigQueryInt — coerce safely to number. */
export const num = (v: unknown): number => {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "object" && "value" in (v as object)) return Number((v as { value: unknown }).value) || 0;
  return Number(v) || 0;
};
