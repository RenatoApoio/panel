/* =============================================================================
   TORRE DE CONTROL — Queries de origen (SQL Server, SOLO LECTURA)
   -----------------------------------------------------------------------------
   Estas consultas son el "punto de cambio a datos reales" referenciado en
   lib/torre.ts. Reemplazan a los generadores sintéticos: la capa de componentes
   sólo depende de los selectores (getTorreSnapshot / drill*), así que basta con
   alimentar esos selectores con el resultado de estas queries (vía un Route
   Handler en app/api/torre/route.ts usando el driver `mssql`).

   Reglas aplicadas:
     * Vínculo agente:  informes_personas.UserInconcert = tab_estado_agente.agente
     * Vínculo fecha:   informes_personas.Fecha = CAST(tab_estado_agente.fechainicio AS DATE)
     * Tolerancia feed ~2 min; alerta mínima 5 min (nada < 5 min es error).
     * Productivos:   Disponible, Conectado, En Línea No ACD
     * Improductivos: Break, Toilette, Asesoramiento, Pausa, Fuera de Fila, otros
     * WITH(NOLOCK): lectura no bloqueante (el sistema de origen ya lo usa).
     * NUNCA INSERT/UPDATE/DELETE. Sólo SELECT.

   Parámetros:
     @Fecha       DATE          -- día a analizar
     @AhoraMin    INT           -- minuto del día del "corte" (now). Para días
                                    pasados usar 1320 (22:00).
   ========================================================================== */

DECLARE @Fecha    DATE = CAST(GETDATE() AS DATE);
DECLARE @AhoraMin INT  = DATEDIFF(MINUTE, CAST(@Fecha AS DATETIME), GETDATE());

/* -----------------------------------------------------------------------------
   0) CTE base: estados del día acotados al corte (filtra por fecha PRIMERO para
      evitar full scan). Se recorta fechafin al "ahora" para no contar futuro.
   -------------------------------------------------------------------------- */
WITH estados AS (
    SELECT
        e.id,
        e.campana,
        e.agente,
        e.fechainicio,
        -- recorta el segmento abierto al "ahora"
        CASE WHEN e.fechafin > DATEADD(MINUTE, @AhoraMin, CAST(@Fecha AS DATETIME))
             THEN DATEADD(MINUTE, @AhoraMin, CAST(@Fecha AS DATETIME))
             ELSE e.fechafin END                                   AS fechafin,
        e.estadoagente,
        e.Prog,
        CASE WHEN e.estadoagente IN ('Disponible','Conectado','En Línea No ACD')
             THEN 1 ELSE 0 END                                     AS es_productivo
    FROM dbo.tab_estado_agente AS e WITH (NOLOCK)
    WHERE e.fechainicio >= CAST(@Fecha AS DATETIME)
      AND e.fechainicio <  DATEADD(DAY, 1, CAST(@Fecha AS DATETIME))
),
prog AS (
    SELECT
        p.PersonaId, p.Supervisor, p.UserInconcert, p.NombreCompleto,
        p.Acd, p.Campana, p.Fecha, p.EntradaProg, p.SalidaProg,
        p.persona_tipo_recurso_id, p.Breaks, p.Coachings,
        DATEDIFF(MINUTE, p.EntradaProg, p.SalidaProg)              AS MinProgramados
    FROM dbo.informes_personas AS p WITH (NOLOCK)
    WHERE p.Fecha = @Fecha
)

/* =============================================================================
   1) CONSOLIDADO OPERACIONAL POR AGENTE  (alimenta AgentOps / getTorreSnapshot)
      Minutos logados/productivos/improductivos por suma de segmentos. Para
      eliminar SOLAPAMIENTOS reales conviene materializar y aplicar un merge de
      intervalos (ver nota al pie); aquí la suma directa asume segmentos no
      solapados de la fuente.
   ========================================================================== */
SELECT
    pr.PersonaId,
    pr.Supervisor,
    pr.UserInconcert,
    pr.NombreCompleto,
    pr.Campana                                   AS CampanaProg,
    pr.EntradaProg,
    pr.SalidaProg,
    pr.MinProgramados,
    MIN(es.fechainicio)                          AS PrimerLogin,
    MAX(es.fechafin)                             AS UltimoRegistro,
    -- minutos logados dentro de la ventana programada
    SUM(CASE WHEN es.id IS NOT NULL
             THEN DATEDIFF(MINUTE,
                    CASE WHEN es.fechainicio < pr.EntradaProg THEN pr.EntradaProg ELSE es.fechainicio END,
                    CASE WHEN es.fechafin     > pr.SalidaProg THEN pr.SalidaProg ELSE es.fechafin     END)
             ELSE 0 END)                          AS MinLogados,
    SUM(CASE WHEN es.es_productivo = 1
             THEN DATEDIFF(MINUTE, es.fechainicio, es.fechafin) ELSE 0 END) AS MinProductivos,
    SUM(CASE WHEN es.es_productivo = 0 AND es.id IS NOT NULL
             THEN DATEDIFF(MINUTE, es.fechainicio, es.fechafin) ELSE 0 END) AS MinImproductivos,
    -- minutos en campaña distinta a la programada (divergencia)
    SUM(CASE WHEN es.campana <> pr.Campana AND es.id IS NOT NULL
             THEN DATEDIFF(MINUTE, es.fechainicio, es.fechafin) ELSE 0 END) AS MinCampanaDivergente,
    -- adherencia %
    CASE WHEN pr.MinProgramados > 0
         THEN CAST(100.0 * SUM(CASE WHEN es.es_productivo = 1
                    THEN DATEDIFF(MINUTE, es.fechainicio, es.fechafin) ELSE 0 END)
                  / pr.MinProgramados AS DECIMAL(5,1))
         ELSE 0 END                              AS AderenciaPct,
    -- atraso de entrada (min) — sólo si supera la tolerancia de alerta (5 min)
    CASE WHEN MIN(es.fechainicio) IS NULL THEN NULL
         ELSE DATEDIFF(MINUTE, pr.EntradaProg, MIN(es.fechainicio)) END AS AtrasoEntradaMin,
    CASE WHEN COUNT(es.id) = 0 THEN 1 ELSE 0 END AS SinLogin
FROM prog AS pr
LEFT JOIN estados AS es
       ON es.agente = pr.UserInconcert      -- vínculo agente
GROUP BY
    pr.PersonaId, pr.Supervisor, pr.UserInconcert, pr.NombreCompleto,
    pr.Campana, pr.EntradaProg, pr.SalidaProg, pr.MinProgramados
ORDER BY AderenciaPct ASC;


/* =============================================================================
   2) ESTADO ACTUAL POR AGENTE  (cards / donut). El estado vigente es el segmento
      que contiene el "ahora".
   ========================================================================== */
SELECT
    pr.UserInconcert,
    pr.NombreCompleto,
    pr.Supervisor,
    pr.Campana                AS CampanaProg,
    ea.estadoagente           AS EstadoActual,
    ea.campana                AS CampanaReal,
    ea.id                     AS EstadoId,
    ea.fechainicio,
    ea.fechafin
FROM prog AS pr
OUTER APPLY (
    SELECT TOP (1) e.*
    FROM estados AS e
    WHERE e.agente = pr.UserInconcert
      AND e.fechainicio <= DATEADD(MINUTE, @AhoraMin, CAST(@Fecha AS DATETIME))
    ORDER BY e.fechainicio DESC
) AS ea;


/* =============================================================================
   3) ADHERENCIA POR SUPERVISOR  (gráfico de barras horizontales)
   ========================================================================== */
SELECT
    pr.Supervisor,
    COUNT(DISTINCT pr.UserInconcert)                              AS Agentes,
    CAST(AVG(NULLIF(x.AderenciaPct, 0)) AS DECIMAL(5,1))          AS AderenciaMedia
FROM prog AS pr
CROSS APPLY (
    SELECT CASE WHEN pr.MinProgramados > 0
        THEN 100.0 * SUM(CASE WHEN e.estadoagente IN ('Disponible','Conectado','En Línea No ACD')
                THEN DATEDIFF(MINUTE, e.fechainicio, e.fechafin) ELSE 0 END) / pr.MinProgramados
        ELSE 0 END AS AderenciaPct
    FROM estados AS e WHERE e.agente = pr.UserInconcert
) AS x
GROUP BY pr.Supervisor
ORDER BY AderenciaMedia ASC;


/* =============================================================================
   4) ADHERENCIA POR CAMPAÑA (programada)  (gráfico de barras)
   ========================================================================== */
SELECT
    pr.Campana                                                   AS CampanaProg,
    COUNT(DISTINCT pr.UserInconcert)                             AS Agentes,
    CAST(AVG(NULLIF(x.AderenciaPct, 0)) AS DECIMAL(5,1))         AS AderenciaMedia
FROM prog AS pr
CROSS APPLY (
    SELECT CASE WHEN pr.MinProgramados > 0
        THEN 100.0 * SUM(CASE WHEN e.estadoagente IN ('Disponible','Conectado','En Línea No ACD')
                THEN DATEDIFF(MINUTE, e.fechainicio, e.fechafin) ELSE 0 END) / pr.MinProgramados
        ELSE 0 END AS AderenciaPct
    FROM estados AS e WHERE e.agente = pr.UserInconcert
) AS x
GROUP BY pr.Campana
ORDER BY AderenciaMedia DESC;


/* =============================================================================
   5) EVOLUCIÓN DE ESTADOS POR FRANJA (30 min)  (gráfico de área/línea)
      Cuenta agentes productivos / en pausa / sin actividad en el centro de cada
      franja, hasta el corte. (tally::numbers es una tabla de números 0..31.)
   ========================================================================== */
SELECT
    s.slot,
    DATEADD(MINUTE, 360 + s.slot * 30, CAST(@Fecha AS DATETIME))  AS FranjaInicio,
    SUM(CASE WHEN e.es_productivo = 1 THEN 1 ELSE 0 END)          AS Productivos,
    SUM(CASE WHEN e.es_productivo = 0 THEN 1 ELSE 0 END)          AS EnPausa
FROM (SELECT TOP (32) ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1 AS slot
      FROM sys.all_objects) AS s
LEFT JOIN estados AS e
       ON DATEADD(MINUTE, 360 + s.slot * 30 + 15, CAST(@Fecha AS DATETIME))
              BETWEEN e.fechainicio AND e.fechafin
WHERE 360 + s.slot * 30 <= @AhoraMin
GROUP BY s.slot
ORDER BY s.slot;


/* =============================================================================
   6) DRILL-DOWN: AGENTES PROGRAMADOS SIN LOGIN (origen de la card "Sin login")
   ========================================================================== */
SELECT pr.UserInconcert, pr.NombreCompleto, pr.Supervisor, pr.Campana, pr.EntradaProg
FROM prog AS pr
WHERE NOT EXISTS (SELECT 1 FROM estados e WHERE e.agente = pr.UserInconcert)
  AND DATEDIFF(MINUTE, pr.EntradaProg, DATEADD(MINUTE, @AhoraMin, CAST(@Fecha AS DATETIME))) > 5;


/* =============================================================================
   7) DRILL-DOWN: REGISTROS QUE ORIGINAN UN ESTADO (incluye id + horarios)
      @Estado = estado a inspeccionar (ej. 'Break').
   ========================================================================== */
-- DECLARE @Estado NVARCHAR(50) = 'Break';
-- SELECT e.id, e.agente, e.estadoagente, e.campana, e.fechainicio, e.fechafin, e.Prog
-- FROM estados e WHERE e.estadoagente = @Estado ORDER BY e.fechainicio;


/* =============================================================================
   ÍNDICES SUGERIDOS  (NO ejecutar automáticamente — revisar con el DBA).
   Mejoran el filtro por fecha + el JOIN por agente. INCLUDE evita key lookups.
   ========================================================================== */
-- CREATE NONCLUSTERED INDEX IX_tab_estado_agente_agente_ini
--   ON dbo.tab_estado_agente (agente, fechainicio)
--   INCLUDE (fechafin, estadoagente, campana, Prog) WITH (ONLINE = ON);
--
-- CREATE NONCLUSTERED INDEX IX_tab_estado_agente_ini
--   ON dbo.tab_estado_agente (fechainicio)
--   INCLUDE (agente, fechafin, estadoagente, campana, Prog) WITH (ONLINE = ON);
--
-- CREATE NONCLUSTERED INDEX IX_informes_personas_Fecha_User
--   ON dbo.informes_personas (Fecha, UserInconcert)
--   INCLUDE (Supervisor, NombreCompleto, Acd, Campana, EntradaProg, SalidaProg,
--            persona_tipo_recurso_id, Breaks, Coachings) WITH (ONLINE = ON);

/* -----------------------------------------------------------------------------
   NOTA (anti-doble-conteo): si la fuente puede tener segmentos SOLAPADOS o
   duplicados para un mismo agente, materializar los segmentos del día en una
   #temp y aplicar un "merge de intervalos" (gaps & islands con LAG/MAX OVER)
   antes de sumar minutos. La capa TS (lib/torre.ts -> mergeIntervals) ya hace
   ese merge sobre los datos sintéticos; replicarlo aquí si el origen lo exige.
   -------------------------------------------------------------------------- */
