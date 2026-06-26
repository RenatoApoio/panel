# SkyTel · Contact Center Analytics

Painel web de operação de contact center, construído sobre a estratégia tecnológica
oficial da SkyTel (ver `Recomendación de estrategia tecnológica para desarrollo.txt`):

- **Next.js 15 + React 19 + TypeScript** (framework único web + API)
- **Tailwind CSS** para o layout (cabe na viewport, sem barras de rolagem)
- **Recharts** para os gráficos
- **next-themes** para o seletor de temas
- **@google-cloud/bigquery** como cliente de dados
- Pronto para deploy em **Google Cloud Run** (Managed Services First)

A maior parte do painel já lê **dados reais do BigQuery** (camada Gold
`py_dev_gold`). A credencial nunca chega ao browser: as consultas rodam no
servidor (Route Handlers) e o cliente só recebe agregados.

---

## Rodar localmente

```bash
npm install
npm run dev      # http://localhost:3000
```

Build de produção:

```bash
npm run build
npm run start
```

Requisitos: Node 18.18+ (testado em Node 22).

**Acesso ao BigQuery em DEV:** o cliente (`lib/bq.ts`) remove
`GOOGLE_APPLICATION_CREDENTIALS` em ambiente não-produtivo e usa o **ADC do
usuário** (`gcloud auth application-default login` com uma conta que tenha
leitura no dataset Gold). Em produção, usa uma Service Account read-only
dedicada via `GOOGLE_APPLICATION_CREDENTIALS`.

Variáveis de ambiente (opcionais — há defaults em `lib/bq.ts`):

```
BQ_PROJECT=skytel-dwh-py-dev
BQ_DATASET=py_dev_gold
BQ_LOCATION=southamerica-east1
```

A tabela de origem é `${BQ_PROJECT}.${BQ_DATASET}.fct_inconcert_interactions`
(multicanal, atualizada **D-1**), com `dim_campaign` para resolver o **cliente**
(`campaign` → `campaign_code` → `client_code`).

**Escopo do painel:** contam como Recibidas/Atendidas/Abandonadas apenas as
**llamadas entrantes que chegam à fila** — `type='call' AND is_inbound AND NOT is_pure_ivr`
(definido em `BASE_SCOPE`, [`lib/bq.ts`](lib/bq.ts)). IVR puro, salientes e outros
canais (e-mail/chat) ficam de fora para não distorcer KPIs e tempos.

---

## O que o painel entrega

- **Filtros globais dinâmicos**: **Meses** (multi-seleção — um, vários ou meses de
  anos diferentes), **Cliente**, **Campaña** (multi-seleção, filtrada pelo Cliente).
  Vazio = "todos". Todo o painel reage. Para visão de um dia específico, use a aba
  **Seguimiento** (intradiária).
- **Faixa de KPIs** com comparação vs. período anterior (↑/↓): Recibidas, Atendidas,
  Abandonadas, % Atención, % SLA 150, TME, TMO, % Conversión.
- **8 vistas** (layout que cabe na viewport):
  - **Resumen** — tendência TME/TMO, volume mensal, atención, SLA, insights e tabela.
  - **Torre de Control** — cockpit quase real-time: adherencia por supervisor/campaña,
    estado atual dos agentes, evolução de estados por franja, ranking de desvíos e
    drill-down de origem de cada métrica.
  - **Seguimiento** — visão intradiária (slots de 30 min) vs. baseline (mediana/P25/P75
    das últimas N semanas no mesmo dia da semana), com ranking de agentes do dia.
  - **WFM** — base para forecast / headcount programado vs. real.
  - **Por Franja** — volume por franja horária (barras) + % atención (linha).
  - **Mapa de Calor** — dia × hora, intensidade por volume, alerta de SLA baixo.
  - **Tipificaciones** — ranking de motivos de contato.
  - **Detalle** — tabelas completas (mensal e por franja).
- **Temas**: Clean Claro (padrão), Escuro e Corporativo SkyTel — trocáveis em 1 clique.
- **Insights** (heurístico hoje; ponto de integração com LLM marcado no código).

### Estado das fontes de dados

| Área | Fonte | Estado |
|------|-------|--------|
| Resumen · Franja · Mapa · Tipificaciones · Detalle · KPIs | BigQuery (`py_dev_gold`) | ✅ Conectado |
| Seguimiento (intradiário) | BigQuery (`getDay`) | ✅ Conectado |
| Torre de Control | Sintético/determinístico (`lib/torre.ts`) | ⚠️ Queries de produção prontas em `sql/torre.sql` — falta plugar SQL Server |
| WFM (forecast, HC prog/real) | Campos zerados | ⚠️ Aguardando fonte de escala/forecast |

---

## Estrutura

```
app/
  layout, providers (tema + filtros), página
  api/
    meta/        opções de filtro (anos, meses, servicios, campañas, agentes)
    aggregates/  KPIs, mensal, franja, heat, tips (Resumen/Franja/Mapa/Tip/Detalle)
    day/         série intradiária + baseline + agentes (Seguimiento)
components/
  charts/   Recharts + heatmap + gauge + donut
  tables/   tabelas mensal e por franja
  daily/    vista Seguimiento (intradía, staffing, desvíos, agentes)
  torre/    vista Torre de Control (cards, donut, adherencia, drill-down)
  wfm/      vista WFM
  ui/       Card, Select, Drawer, ThemeToggle
lib/
  bq.ts          cliente BigQuery (server-only) + estratégia de auth DEV/PROD
  queries.ts     consultas parametrizadas (meta / aggregates / day)
  snapshot.ts    cache client-side preenchido pelos providers
  data.ts        selectors finos (agregados) que leem do snapshot
  daily.ts       selectors finos (intradía) que leem do snapshot
  torre.ts       Torre de Control — HOJE sintético; *** ponto de troca p/ SQL Server ***
  types.ts       modelo de domínio + helpers (% atención, SLA, etc.)
  filters.tsx / dailyFilters.tsx / torreFilters.tsx  contextos de filtros
  format.ts      formatação es-ES (244.694 / 35,3 %)
  useThemeColors.ts  resolve cores do tema para os gráficos
sql/
  torre.sql      queries de produção (SQL Server, SOLO LECTURA) p/ a Torre de Control
```

O contrato entre dados e UI são os **selectors** + os **payloads** tipados em
`lib/types.ts` (`MetaPayload`, `AggPayload`, `DayPayload`). Trocar a fonte de
dados não muda a interface.

---

## Próximo passo: conectar a Torre de Control (SQL Server)

A Torre hoje usa dados sintéticos determinísticos. As consultas de produção
(somente leitura, com `WITH(NOLOCK)`, índices sugeridos e tratamento de
intervalos sobrepostos) já estão em [`sql/torre.sql`](sql/torre.sql). Cruzam:

```
informes_personas.UserInconcert = tab_estado_agente.agente
informes_personas.Fecha         = CAST(tab_estado_agente.fechainicio AS DATE)
```

Para ligar nos dados reais:

1. Criar um Route Handler `app/api/torre/route.ts` usando o driver `mssql`.
2. Alimentar os selectors públicos de `lib/torre.ts` (`getTorreSnapshot` / `drill*`)
   com o resultado dessas queries. A camada de componentes não muda.

---

## Próximo passo: IA integrada (Gemini / Claude)

O painel [`components/InsightsPanel.tsx`](components/InsightsPanel.tsx) já mostra
insights — hoje gerados por regras. Substituir a heurística por uma *Server Action*
que envia um resumo da seleção atual para:

- **Gemini via Vertex AI** (mesmo projeto GCP / billing), ou
- **Claude (API Anthropic)**.

Evolução natural: **text-to-SQL** — usuário pergunta em linguagem natural, o LLM
gera o SQL sobre o schema da Gold, executa no BigQuery e o painel plota o resultado.

---

## Deploy (Cloud Run)

App Next.js padrão; build via `npm run build`. Para Cloud Run, empacotar em
container (Dockerfile com `next start`) e publicar — sem gerenciar servidor,
conforme a política "Managed Services First". Fornecer a Service Account
read-only via `GOOGLE_APPLICATION_CREDENTIALS`.

> Lint desabilitado no build de produção (`next.config.mjs`). Nenhuma credencial
> real é commitada.
```