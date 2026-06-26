# Guia de Projetos · SkyTel BPO

> Playbook reutilizável para novos projetos internos (AR / PY / UY / BR / RD).
> Consolida stack, layout, conexões (Cloud / SQL), acesso ao servidor `10.1.12.51`,
> publicação no IIS + PM2, padrão de `.env` e fluxo de git.
> **Copie este arquivo para a raiz de cada projeto novo e ajuste o que for específico.**
>
> ⚠️ Contém hosts/credenciais internos — manter em repositório **privado**.

---

## 0. Norte estratégico (estratégia tecnológica oficial)

> Base: `Recomendación de estrategia tecnológica para desarrollo`. O objetivo é **um stack
> único e unificado** (hoje há 5+ stacks, inviáveis de manter), eficiente, versátil, simples e escalável.

**Decisão central:** ecossistema **JavaScript / TypeScript** unificado, com **Next.js** (web + API),
**React Native** (mobile iOS/Android) e **VS Code** como IDE único — um só idioma e princípios para todo
produto digital ("One SkyTel"), com *code sharing* entre web e mobile.

**4 pilares arquiteturais:**
1. **Cloud — "Managed Services First"** (Google Cloud): priorizar serviços gerenciados —
   **Cloud Run** (serverless compute), **Cloud SQL** (Postgres gerenciado), **Cloud IAM** (acesso).
2. **Cibersegurança — "Defense in Depth"**: **WAF** (Cloud Armor, anti-DDoS) → **API Gateway** (Apigee/Cloud API Gateway, rate limiting, roteamento) → **IAM** centralizado → authn/authz na app.
3. **Escalabilidade horizontal desde o dia 1**: microserviços pequenos e independentes em serverless (Cloud Run), de 0 a milhares de instâncias sob demanda.
4. **Arquitetura empresarial por "bricks"** padronizados (abaixo).

**Bricks fundacionais:** (1) compute serverless escalável; (2) API Gateway como porta única;
(3) comunicação service-to-service **event-driven** (managed message queue) em vez de ESB monolítico;
(4) camada de **cache in-memory distribuída** (Redis); (5) **orquestração**/BPM via microserviços para fluxos longos com estado.

**Estratégia de dados:** a melhor base para cada caso — **PostgreSQL/Cloud SQL** (relacional),
**NoSQL documental** (dados semiestruturados), **Redis** (cache/sessão/tempo real). *(Para DW/analytics: BigQuery.)*

**Qualidade / engenharia:** **TDD** padrão; **Jest + React Testing Library** (unit/integração);
**Cypress/Playwright** (E2E); refactoring contínuo; **Docker**; **DDD** para limites de serviço.

**Cloud-native:** **CI/CD** (testes + deploy automáticos), **IaC** (Terraform — infra versionável),
**observabilidade** (logging/métricas/tracing).

> ⚠️ **Alvo vs realidade atual:** o **alvo** acima é GCP serverless (Cloud Run + CI/CD + IaC). A
> **realidade atual** (descrita nas seções seguintes) ainda é **IIS + PM2 on-prem** no `10.1.12.51`,
> deploy manual via robocopy/WMI, e SQL Server/MySQL legados + BigQuery. **Novos projetos devem adotar o
> stack (Next.js/TS) já**, e migrar para o alvo (Cloud Run/CI/CD) conforme viável. As seções 5–6 descrevem
> como publicar **hoje**; trate-as como transitórias.

---

## 1. Tecnologia que a empresa usa (stack padrão)

| Camada | Tecnologia |
|--------|------------|
| **Frontend** | **Next.js 15** (App Router) + **React 19** + **TypeScript** + **Tailwind CSS 3** + **Recharts** (gráficos) + **next-themes** (temas) |
| **Backend** (quando precisa de API própria) | **NestJS** + Node 18.18+ (testado em Node 22) |
| **Banco analítico / DW** | **Google BigQuery** (projeto `skytel-dwh-py-dev`, camadas `py_dev_bronze` / `py_dev_silver` / `py_dev_gold`) |
| **Bancos operacionais** | **SQL Server** (COPC, DB52/EVA) · **MySQL** (RH/SGI) |
| **Hospedagem** | **IIS** (proxy reverso: URL Rewrite + ARR) → **PM2** (processos Node) num servidor **Windows** (`10.1.12.51`) |
| **Cloud** | **Google Cloud Platform** (BigQuery; Cloud Run como opção "Managed Services First") |
| **Process manager** | **PM2** rodando como serviço do Windows (NÃO há Docker/K8s/systemd em prod) |
| **Deploy** | Build local → `robocopy` p/ UNC do servidor → restart PM2 via WMI. Sem CI/CD externo. |
| **Domínio público** | `https://datadriven.skytel.tech/<app>/` |

**Princípio de arquitetura ("Managed Services First"):** preferir serviços gerenciados;
trocar a fonte de dados sem mudar a UI (camada de dados isolada atrás de *selectors*).

---

## 2. Layout / arquitetura de um app Next.js (modelo)

App servido como **sub-path** de `datadriven.skytel.tech` (ex.: `/panel`), com `output: 'standalone'`.

```
app/
  layout.tsx, providers.tsx, page.tsx
  api/<recurso>/route.ts      # Route Handlers (rodam no servidor; credenciais NUNCA vão ao browser)
components/
  charts/  tables/  ui/  <feature>/   # UI por feature
lib/
  bq.ts        # cliente BigQuery (server-only) + escopo base   *** PONTO DE TROCA DE FONTE ***
  queries.ts   # consultas SQL parametrizadas (server-only)
  < db>.ts     # cliente SQL Server / MySQL (server-only), se houver
  snapshot.ts  # cache client-side preenchido pelos providers
  data.ts      # selectors finos que leem do snapshot
  types.ts     # modelo de domínio + payloads tipados (contrato dados↔UI)
  filters.tsx  # contexto(s) de filtro (React Context)
  format.ts    # formatação local (es-ES / pt-BR)
next.config.mjs   # output:'standalone', basePath:'/<app>', assetPrefix:'/<app>'
```

**Padrão de dados (camadas):**
`BigQuery/SQL` → `lib/queries.ts` (server-only) → `app/api/*/route.ts` → `lib/snapshot.ts` (cache no browser) → *selectors* (`data.ts`) → componentes.
Os componentes só dependem dos **selectors** e dos **payloads tipados** (`types.ts`) — trocar a fonte não muda a UI.

**`next.config.mjs` mínimo para publicar como sub-path:**
```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },   // protótipo: não falhar build por lint
  output: "standalone",                    // gera server.js para o PM2
  basePath: "/<app>",                      // ⚠️ a raiz "/" dá 404 — acessar /<app>
  assetPrefix: "/<app>",
  serverExternalPackages: ["@google-cloud/bigquery"], // libs server-only fora do bundle
};
export default nextConfig;
```
> Lembre: com `basePath`, a app vive em `http://host/<app>` (a raiz `/` retorna 404 — é esperado).

---

## 3. Conexão com o Cloud (BigQuery) — se necessário

```bash
npm install @google-cloud/bigquery
```

**`lib/bq.ts` (server-only):**
```ts
import "server-only";
import { BigQuery } from "@google-cloud/bigquery";

// DEV: usa o ADC do usuário (gcloud). Remove um GOOGLE_APPLICATION_CREDENTIALS
// herdado que aponte para outra SA. PROD: mantém a SA read-only dedicada.
if (process.env.NODE_ENV !== "production") delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

export const PROJECT_ID = process.env.BQ_PROJECT   || "skytel-dwh-py-dev";
export const LOCATION   = process.env.BQ_LOCATION  || "southamerica-east1";
export const DATASET    = process.env.BQ_DATASET   || "py_dev_gold";

let _c: BigQuery | null = null;
const client = () => (_c ||= new BigQuery({ projectId: PROJECT_ID }));

export async function bqQuery<T = Record<string, unknown>>(query: string, params = {}): Promise<T[]> {
  try { const [rows] = await client().query({ query, params, location: LOCATION }); return rows as T[]; }
  catch (e) { console.error("[bq]", (e as Error)?.message); return []; }   // ⚠️ ver nota abaixo
}
```

**Autenticação:**
- **DEV** (máquina do dev): `gcloud auth login` + `gcloud auth application-default login`
  (conta `renato.silva@skytel.com.br`). O cliente usa o **ADC do usuário**.
- **PROD**: **Service Account read-only** via `GOOGLE_APPLICATION_CREDENTIALS` apontando para a chave JSON.
  Papéis mínimos: `roles/bigquery.jobUser` (no projeto) + `roles/bigquery.dataViewer` (no dataset).

⚠️ **Reauth (importante):** a org força reautenticação periódica → o **ADC de usuário expira sozinho**
(`invalid_grant / invalid_rapt`) e o app passa a retornar vazio. **Em produção use sempre Service Account.**
Se um dia ver "tudo zerado", quase sempre é auth — renove o login e reinicie o processo.

⚠️ **Não mascarar erro como vazio:** o `catch → return []` faz erro de auth/rede parecer "sem dados".
Em produção, considere distinguir *erro* de *vazio* no banner da UI.

**Cross-dataset:** dá para `LEFT JOIN` entre datasets do mesmo projeto
(ex.: `py_dev_gold.fato` × `py_dev_silver.staging` por uma chave). Tabelas SCD2 têm `is_current`/`valid_from`/`valid_to` → filtre `is_current = TRUE`.

---

## 4. Conexão com SQL Server / MySQL — se necessário

### 4.1 SQL Server (driver `mssql`)
```bash
npm install mssql
```
```ts
const cfg = {
  server: process.env.DB_HOST, port: Number(process.env.DB_PORT) || 1433,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_DATABASE,
  options: { encrypt: false, trustServerCertificate: true }, // TLS self-signed
};
```
> `QUOTED_IDENTIFIER ON` é obrigatório (no `sqlcmd` use `-I`). Leitura: `WITH (NOLOCK)`. Nunca DDL/DML sem necessidade.

**Servidores SQL conhecidos:**
| Banco | Host | Porta | DB | Usuário | Obs |
|-------|------|-------|----|---------|-----|
| COPC (principal) | `190.104.179.118` | 1433 | `COPC` | `skyticket` | cross-db `Reportes_BI` no mesmo server |
| DB52 (EVA/NICE) | `10.1.12.52` | 1433 | `eva_reports` | `sa` | dados brutos EVA (read via ETL) |

> Senhas **não** ficam no código — vão no `.env` do servidor (ver §7). Teste rápido:
> `sqlcmd -S "190.104.179.118,1433" -U skyticket -d COPC -I -Q "SELECT TOP 1 * FROM ..."` (senha em `$env:SQLCMDPASSWORD`).

### 4.2 MySQL (RH/SGI, driver `mysql2/promise`)
| Host | Porta | DB | Usuário |
|------|-------|----|---------|
| `35.237.109.140` | 3306 | `rh_skytel` | `renato.silva` |

---

## 5. Acesso ao servidor `10.1.12.51`

| Item | Valor |
|------|-------|
| Host interno / público | `10.1.12.51` / `datadriven.skytel.tech` |
| Acesso a arquivos | UNC: `\\10.1.12.51\c$\...` (RW com as credenciais do dev) |
| Código dos apps | `C:\inetpub\finopsnext\{backend,frontend}` ou `C:\publicações\<app>\` |
| Execução remota | **WMI** `Invoke-WmiMethod Win32_Process.Create` (dispara um `.bat` no servidor) |
| Web server | **IIS** com ARR (`<proxy enabled="true"/>`) — sites `datadriven.skytel.tech`, `Default Web Site`, `portal.unitono.com.br` |
| Process manager | **PM2** (serviço do Windows); logs em `C:\pm2\logs\` |

**Executar comando remoto (padrão `.bat` + WMI):**
```powershell
# 1) cria um .bat one-shot no servidor (evita problema de escape de aspas no WMI)
$bat = "@echo off`r`ncd /d C:\inetpub\finopsnext`r`ncall pm2 restart <proc> > C:\inetpub\finopsnext\_pm2.log 2>&1`r`n"
[System.IO.File]::WriteAllText('\\10.1.12.51\c$\inetpub\finopsnext\_run.bat', $bat, (New-Object System.Text.ASCIIEncoding))
# 2) dispara via WMI
Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create -ArgumentList 'C:\inetpub\finopsnext\_run.bat'
# 3) aguarda e lê o resultado
Start-Sleep -Seconds 10; Get-Content '\\10.1.12.51\c$\inetpub\finopsnext\_pm2.log'
```

---

## 6. Publicar um novo app Next.js no IIS + PM2 (já existem vários)

Tudo **aditivo**: pasta nova + porta nova + processo PM2 novo + regra de proxy nova. Não toca os apps existentes.

### Portas PM2 em uso (conferir SEMPRE antes — o `ecosystem.config.js` NÃO lista todas)
| Porta | Processo |
|-------|----------|
| 3000 / 3001 | finops-api / finops-web |
| 3002 | api-brasil |
| 3003 | skytriagem |
| 3004 | bi-rossi-web |
| 3005 | monitor-bi |
| 3006 | cyber-risk-web |
| 3007 | panel-web |
| **3008+** | **próxima livre** |

> Conferir de verdade no servidor (apps ad-hoc não estão no ecosystem):
> `netstat -ano | findstr LISTENING | findstr ":300 :301"` (via `.bat` + WMI).

### Passos
1. **`next.config.mjs`**: `output:'standalone'`, `basePath:'/<app>'`, `assetPrefix:'/<app>'`.
2. **Build + bundle**:
   ```bash
   npm run build
   mkdir -p .next/standalone/.next && cp -r .next/static .next/standalone/.next/static
   # se houver public/: cp -r public .next/standalone/public
   ```
3. **Robocopy** do bundle para o servidor (`/E` = NÃO apaga extras como `.gcp/`; exit 0–7 = sucesso):
   ```powershell
   robocopy 'c:\Github\<app>\.next\standalone' '\\10.1.12.51\c$\publicações\<app>' /E /NFL /NDL /NJH /NJS /NP
   ```
4. **Credencial (PROD)**: colocar a chave da Service Account em `C:\publicações\<app>\.gcp\sa.json`.
5. **PM2** — adicionar entrada no `ecosystem.config.js` (backup antes!) e subir só ela:
   ```js
   { name: '<app>-web', cwd: 'C:/publicações/<app>', script: 'server.js',
     env: { NODE_ENV: 'production', PORT: '3008',
            GOOGLE_APPLICATION_CREDENTIALS: 'C:/publicações/<app>/.gcp/sa.json' },
     autorestart: true, max_memory_restart: '500M' }
   ```
   `pm2 start ecosystem.config.js --only <app>-web` + `pm2 save` (via `.bat` + WMI).
6. **Proxy IIS** — `C:\publicações\<app>\iis-root\web.config` (só proxy → `localhost:3008/<app>`):
   ```xml
   <rule name="API"  stopProcessing="true"><match url="^api/(.*)"/><action type="Rewrite" url="http://localhost:3008/<app>/api/{R:1}"/></rule>
   <rule name="Root" stopProcessing="true"><match url="^$"/>      <action type="Rewrite" url="http://localhost:3008/<app>"/></rule>
   <rule name="Front" stopProcessing="true"><match url="^(.+)"/>   <action type="Rewrite" url="http://localhost:3008/<app>/{R:1}"/></rule>
   ```
7. **IIS application** (via `.bat` + WMI):
   ```bat
   @echo off
   chcp 65001 >nul
   %windir%\system32\inetsrv\appcmd.exe add app /site.name:"datadriven.skytel.tech" /path:/<app> /physicalPath:"C:\publicações\<app>\iis-root" /applicationPool:"datadriven.skytel.tech"
   ```
8. **Smoke test**: `https://datadriven.skytel.tech/<app>/` → 200; e conferir que os outros apps seguem 200.

### Gotchas de publicação (já tropeçamos neles)
- ⚠️ **Acento em `publicações`** (`ç`/`õ`): o `.bat` do `appcmd` precisa de `chcp 65001` no topo **e** ser salvo **UTF-8 sem BOM**, senão o `physicalPath` corrompe → HTTP 500.19. Conferir com `appcmd list vdir`.
- ⚠️ **`.bat` com fim de linha LF**: **não** usar indireção de variável (`set X=...` + `"%X%"`) — falha. Inline o caminho completo (`%windir%\system32\inetsrv\appcmd.exe`).
- ⚠️ **Renovar credencial / recarregar processo**: use **restart limpo** `pm2 delete <app>-web` **+** `pm2 start ... --only <app>-web`. O `pm2 restart` simples pode deixar **processo zumbi com token velho** em memória (EADDRINUSE) e continuar com dado errado.
- ⚠️ **Redeploy**: `npm run build` → copiar `.next/static` p/ dentro do standalone → `robocopy /E` → restart. `robocopy /E` (não `/MIR`) preserva `.gcp/` no servidor.

---

## 7. Padrão de `.env`

`.env.local` (DEV, **não commitar**) e variáveis no processo PM2 (PROD). Template:

```dotenv
# --- App ---
NODE_ENV=development
PORT=3008

# --- Google Cloud / BigQuery (se usar) ---
BQ_PROJECT=skytel-dwh-py-dev
BQ_DATASET=py_dev_gold
BQ_DATASET_SILVER=py_dev_silver
BQ_LOCATION=southamerica-east1
# PROD: chave da Service Account read-only (DEV usa o ADC do usuário, deixe vazio)
GOOGLE_APPLICATION_CREDENTIALS=./.gcp/sa-reader.json

# --- SQL Server (se usar) ---
DB_HOST=190.104.179.118
DB_PORT=1433
DB_USER=skyticket
DB_PASSWORD=
DB_DATABASE=COPC

# --- MySQL RH (se usar) ---
MYSQL_HOST=35.237.109.140
MYSQL_PORT=3306
MYSQL_DB=rh_skytel
MYSQL_USER=renato.silva
MYSQL_PASSWORD=

# --- Auth / app secrets (se usar) ---
JWT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=https://datadriven.skytel.tech/<app>/api/auth/google/callback
```

**Regras:**
- `.env.local` / `.env` no **`.gitignore`** — segredos **nunca** no código nem no git.
- Chaves de Service Account (`.gcp/*.json`) também no `.gitignore`.
- Em PROD, preferir variáveis no `env` do `ecosystem.config.js` (ou `.env` no servidor) a hardcode.

---

## 8. Git — commitar sempre

- **Ao final de cada alteração concluída**: `git add` + `git commit` + `git push`.
- Mensagem de commit clara (o que mudou e por quê).
- **Nunca** `--force` em `main`; se precisar reescrever, criar branch.
- **Não** usar `--no-verify` (hooks existem por motivo; corrigir a causa).
- **Nunca** commitar segredos (`.env`, chaves `.json`, senhas). Conferir o diff antes.
- Rastreabilidade do que está em prod = git log + logs do PM2 (`C:\pm2\logs\`).

---

## 9. Checklist de projeto novo

- [ ] `next.config.mjs` com `output:'standalone'` + `basePath`/`assetPrefix` = `/<app>`
- [ ] Camada de dados isolada (`lib/bq.ts` ou `lib/<db>.ts` server-only) + `types.ts`
- [ ] `.gitignore` cobrindo `.env*`, `.gcp/`, `node_modules`, `.next`
- [ ] `.env.local` em DEV; Service Account read-only para PROD
- [ ] Porta PM2 livre (conferir `netstat`) + entrada no `ecosystem.config.js`
- [ ] `web.config` de proxy + IIS application (cuidado com acento/BOM/LF)
- [ ] Smoke test 200 no `/<app>/` e nos apps vizinhos
- [ ] `git push` ao final

---

## 10. Apêndice — Migração para Cloud Run (alvo oficial)

Quando um app for promovido do IIS/PM2 (§6) para o **alvo serverless** (§0). Maior ganho:
**a Service Account fica anexada ao serviço** → sem chave JSON no disco e **sem o problema de reauth do ADC**
(o app autentica no BigQuery/Cloud SQL pela identidade do serviço, 24/7, sem expirar).

**10.1 Dockerfile** (Next.js `output:'standalone'`):
```dockerfile
FROM node:22-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production
# standalone traz server.js + node_modules mínimos; static e public à parte
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# COPY --from=build /app/public ./public   # se houver
EXPOSE 8080
ENV PORT=8080
CMD ["node", "server.js"]
```
> Em Cloud Run o `basePath` normalmente não é necessário (cada serviço tem seu domínio/rota no API Gateway).
> Se mantiver sub-path atrás de gateway, conserve `basePath`/`assetPrefix`. `PORT=8080` é o default do Cloud Run.

**10.2 Build, push e deploy:**
```bash
# Service Account read-only dedicada (uma vez)
gcloud iam service-accounts create <app>-run --display-name="<app> Cloud Run"
gcloud projects add-iam-policy-binding skytel-dwh-py-dev \
  --member="serviceAccount:<app>-run@skytel-dwh-py-dev.iam.gserviceaccount.com" \
  --role="roles/bigquery.jobUser"
# + roles/bigquery.dataViewer no dataset; roles/cloudsql.client se usar Cloud SQL

# build + deploy (Cloud Build empacota a imagem)
gcloud run deploy <app> \
  --source . \
  --region southamerica-east1 \
  --service-account <app>-run@skytel-dwh-py-dev.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --set-env-vars BQ_PROJECT=skytel-dwh-py-dev,BQ_DATASET=py_dev_gold,BQ_LOCATION=southamerica-east1
```
> Com a SA anexada (`--service-account`), **NÃO** defina `GOOGLE_APPLICATION_CREDENTIALS`: o ADC do ambiente
> resolve pela identidade do serviço. Lembre de manter o `if (NODE_ENV!=='production') delete GAC` do `lib/bq.ts`.

**10.3 Segredos** (senhas SQL etc.) via **Secret Manager**, não em env plano:
```bash
echo -n 'minha-senha' | gcloud secrets create <app>-db-pass --data-file=-
gcloud run services update <app> --update-secrets DB_PASSWORD=<app>-db-pass:latest
```

**10.4 Itens do alvo a completar:**
- **CI/CD**: pipeline (Cloud Build trigger no push) → build + testes (Jest/Cypress) + `gcloud run deploy`.
- **IaC**: descrever serviço, SA e secrets em **Terraform** (versionável/auditável).
- **API Gateway / Cloud Armor** na frente, se for exposição pública sensível.
- **SQL Server legado**: Cloud Run alcança IPs internos via **Serverless VPC Connector** (ou migrar para **Cloud SQL/Postgres**, conforme §0).
- Desligar o processo PM2 e a IIS application antigos só **após** o serviço novo validado (smoke test + paralelo).
```
