# INFRA-REFERENCIA.md

Referência consolidada de **bancos de dados, servidores, deploy, automação e padrões** usados no projeto FinOpsNext.
Use como modelo inicial em outros projetos internos da SkyTel BPO (Argentina / Paraguay / Uruguay / Brasil / RD).

> **Atualizado:** 2026-06-16
> **Stack:** Next.js 14 (frontend) + NestJS (backend) + SQL Server 2019 + MySQL (RH) + IIS + PM2 + Task Scheduler

---

## 1. Bancos de dados

### 1.1 SQL Server — COPC (DB principal)

Banco operacional/financeiro consolidado. Centraliza Resultados_Operacion, Facturacion_Real, Custos, Presupuesto, ClientesSemOperacao, TablaNAConfig, analisis_historico, etc.

| Item              | Valor                                                         |
|-------------------|---------------------------------------------------------------|
| Host              | `190.104.179.118`                                             |
| Porta             | `1433`                                                        |
| Database          | `COPC`                                                        |
| Usuário           | `skyticket`                                                   |
| Senha             | `__REDACTED_VER_ENV__`                                                |
| Cross-database    | `Reportes_BI.dbo.diccionario_financiero` (mesmo server)       |
| Server name       | `SPYAS1V-DWH`                                                 |
| TLS               | self-signed (use `encrypt: false, trustServerCertificate: true` no driver) |
| QUOTED_IDENTIFIER | `ON` obrigatório (use `-I` no sqlcmd ou `set ANSI_NULLS ON`)  |

**Tabelas-chave (em COPC):**
- `Resultados_Operacion` — métricas operacionais mensais (HC, Hs, SLA, TMO, ocupação, abandono...)
- `Facturacion_Real` — receita realizada por (Mes, Pais, Cliente)
- `Costos` (legacy `dbo.COSTOS`) — custos por operação
- `Presupuesto` — orçamento anual mensalizado
- `ClientesSemOperacao` — **blacklist**: clientes que devem ser deletados de Resultados_Operacion (NÃO virar N/A)
- `TablaNAConfig` — marca campos como N/A por (Pais, Cliente, Campo)
- `vw_Dimensionamento_Norm` — view com de-para CARREFOUR (CAMPANA → 3 sub-clientes)
- `analisis_historico` — análises de IA persistidas (com coluna `lang` para auto-tradução)
- `Resultados_Atualizacao_Log` — log da SP `sp_AtualizarResultadosOperacao` (RunId, Bloco, ExecutadoEm, FilasAfetadas, Erro)

**Stored Procedure principal:**
- `dbo.sp_AtualizarResultadosOperacao` — 22+ blocos `BEGIN TRY ... END CATCH` que populam Resultados_Operacion de várias fontes. Roda diária via **SQL Agent às 03:00 (ART)**.

**Conexão de testes rápidos no shell (PowerShell):**
```pwsh
$env:SQLCMDPASSWORD = '__REDACTED_VER_ENV__'
sqlcmd -S "190.104.179.118,1433" -U skyticket -d COPC -I -Q "SELECT TOP 1 * FROM Resultados_Operacion"
```

---

### 1.2 SQL Server — DB52 (Reportes EVA)

Servidor secundário com dados brutos do EVA (NICE inContact) — Atendimentos, Pausas, Logueo.

| Item     | Valor          |
|----------|----------------|
| Host     | `10.1.12.52`   |
| Porta    | `1433`         |
| Database | `eva_reports`  |
| Usuário  | `sa`           |
| Senha    | `__REDACTED_VER_ENV__`     |

**Uso:** apenas leitura via ETL (`backend/src/etl/etl.service.ts`) — não há linked server, o ETL faz o `INSERT ... SELECT` no Node.

---

### 1.3 MySQL — SGI rh_skytel (Sistema de RH)

Sistema de RH cobrindo AR + PY + UY + RD. Contém pessoas, contratos, turnos, férias, permisos.

| Item     | Valor                  |
|----------|------------------------|
| Host     | `35.237.109.140`       |
| Porta    | `3306`                 |
| Database | `rh_skytel`            |
| Usuário  | `renato.silva`         |
| Senha    | `__REDACTED_VER_ENV__`         |
| Driver   | `mysql2/promise`       |

**Tabelas-chave:**
- `personas` — cadastro de pessoas (`id`, `nro_doc`, `fecha_ingreso`, `borrado`, `puesto_id`, `sucursal_id`)
  - filtros canônicos: `borrado=0 AND puesto_id=30 AND sucursal_id=1`
  - **não tem `fecha_baja`** — use `rh_agente_turnos` para validar atividade em mês passado
- `rh_agente_turnos` — vínculo pessoa↔turno (`persona_id`, `id_turno`, `fecha_hasta`, `estado`)
- `rh_turnos_copy` — definição de turno (`id`, `id_campana`, `estado`)
- `rh_campana` — campanha (`id`, `nombre`)
- `rhcontrol_detalle_permiso` — férias/permisos (`tipo=12 estado=17` = férias aprovada; `fecha_inicio`, `fecha_fin`)

**Pipeline canônico pessoa → cliente_fin:**
```
personas → rh_agente_turnos → rh_turnos_copy → rh_campana → Reportes_BI.diccionario_financiero (rh_campana_id ou nome) → cliente_fin
```

---

### 1.4 Tabela ponte: `diccionario_financiero`

Localizada em `Reportes_BI.dbo.diccionario_financiero` (mesmo server COPC). Faz o **de-para crítico** entre IDs/nomes do SGI (RH) e o nome canônico de cliente usado em Resultados_Operacion.

Colunas-chave: `rh_campana_id`, `CAMPANA` (nome), `cliente_fin`, `deleted_at`.

**Sempre filtrar `WHERE deleted_at IS NULL`.**

---

## 2. Servidores e onde publicar

### 2.1 Servidor de aplicação — `10.1.12.51`

| Item             | Valor                                            |
|------------------|--------------------------------------------------|
| Host             | `10.1.12.51` (interno) / `datadriven.skytel.tech` (público) |
| Backend path     | `\\10.1.12.51\c$\inetpub\finopsnext\backend\`    |
| Frontend path    | `\\10.1.12.51\c$\inetpub\finopsnext\frontend\`   |
| URL pública      | `https://datadriven.skytel.tech/finopsnext/`     |
| Web server       | IIS (proxy reverso) → PM2 nas portas 3000/3001   |

#### 2.1.1 Topologia IIS — verificada via `applicationHost.config` (2026-06-16)

O `10.1.12.51` roda IIS com vários sites. Os relevantes:

| Site (id) | App Pool | Raiz física | Observação |
|-----------|----------|-------------|------------|
| `datadriven.skytel.tech` (6) | `datadriven.skytel.tech` | `C:\publicações\DataDriven` | App **ASP.NET MVC** (portal); é a raiz do domínio público |
| `Default Web Site` (1) | `DefaultAppPool` | `C:\inetpub\wwwroot` | hospeda `/DataDriven`, `/TabuladorContaSimplesSac` |
| `portal.unitono.com.br` (2) | `portal.unitono.com.br` | `C:\inetpub\wwwroot\Portal` | dezenas de `/Tabulador*` e `/Painel*` |

Aplicações sob o site `datadriven.skytel.tech` (cada uma é uma *IIS application* → `C:\publicações\...` ou `C:\PublicacoesDataDriven\...`): `/finopsnext`, `/FinOps`, `/TabuladorLeoMadeiras`, `/PainelCatraca`, `/Ponto`, `/PainelSkytelErrosOperacionais`, `/PowerBI`, `/CRMSisprime`, `/bi_rossi`, … (lista completa no `applicationHost.config`).

**Como o `finopsnext` é exposto (esclarecido em 2026-06-16):** É uma **IIS application** do site `datadriven.skytel.tech`:
- `path=/finopsnext` → `physicalPath=C:\publicações\finopsnext` (app pool **`DefaultAppPool`**).
- Essa pasta contém **só um `web.config`** com proxy reverso (URL Rewrite + ARR, que está **habilitado** no servidor — `<proxy enabled="true"/>`). Regras: `^api/(.*)`→`localhost:3000/api/{R:1}`; `^$`→`localhost:3001/finopsnext`; `^(.+)`→`localhost:3001/finopsnext/{R:1}`; + outbound rule p/ corrigir o header `Location` do OAuth.
- A pasta `C:\publicações\DataDriven\finopsnext` (vazia) e o `C:\inetpub\finopsnext\iis-root\web.config` são **resquícios** — não é de onde o IIS serve. O código real do app fica em `C:\inetpub\finopsnext\{backend,frontend}` (PM2).

> **Modelo para novos painéis Next.js como sub-path:** replicar exatamente este padrão — uma IIS application apontando para uma pasta com só o `web.config` de proxy, + processo PM2 numa porta livre. Ver 2.6.

### 2.2 Process manager — PM2 (Windows)

**Nomes dos processos no 10.1.12.51 — usar EXATAMENTE estes:**

| Processo | App                  |
|----------|----------------------|
| `finops-api` | NestJS backend (porta 3000) |
| `finops-web` | Next.js frontend (porta 3001) |

> ⚠️ **Atenção:** `pm2 restart finops-api` retorna `exit 0` mesmo com o nome errado, **mas não restarta**. Sempre conferir o output (`✓ restart`).

**Restart remoto via WMI (PowerShell na máquina local):**
```pwsh
# Criar um .bat one-shot pra evitar problema de escape de aspas no WMI
'@echo off
call pm2 restart finops-api > C:\inetpub\finopsnext\_pm2-restart.log 2>&1
' | Set-Content -Path '\\10.1.12.51\c$\inetpub\finopsnext\_restart-api.bat' -Encoding ASCII

Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create `
  -ArgumentList 'C:\inetpub\finopsnext\_restart-api.bat'
# espera ~8s e lê o log
Get-Content '\\10.1.12.51\c$\inetpub\finopsnext\_pm2-restart.log'
```

### 2.3 Deploy — fluxo completo

O **Claude (agente de IA assistente)** publica direto no servidor de produção como parte do fluxo de trabalho normal — sem ticket, sem intermediário, sem pipeline CI/CD externo. Esta seção descreve **como** e **com quais permissões**.

#### Fluxo padrão (após uma alteração de código)

1. **Edita** os arquivos em `c:\Github\FinOpsNext\` (workspace local na máquina do dev).
2. **Build local** (`npm run build` no `backend/` e/ou `frontend/`).
3. **Robocopy** do diretório de build para o caminho UNC do servidor.
4. **Restart** do processo PM2 correspondente via WMI remoto.
5. **Smoke test** rápido (curl/health check / sqlcmd).
6. **`git add` + `git commit` + `git push`** para o remoto.

> Os passos 2–4 são executados **sequencialmente em um único turno** do agente. Não há aprovação manual entre etapas — a confiança vem da rastreabilidade (git log + Resultados_Atualizacao_Log + PM2 logs).

#### Backend (NestJS)

```pwsh
cd c:\Github\FinOpsNext\backend
npm run build   # gera dist/

# 1) Espelha dist/ pra produção
robocopy c:\Github\FinOpsNext\backend\dist `
         \\10.1.12.51\c$\inetpub\finopsnext\backend\dist `
         /MIR /NFL /NDL /NJH /NJS /NP

# 2) Restart finops-api (vide 2.2)
Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create `
  -ArgumentList 'C:\inetpub\finopsnext\_restart-api.bat'
```

#### Frontend (Next.js 14)

```pwsh
cd c:\Github\FinOpsNext\frontend
npm run build   # gera .next/

# 1) Espelha .next/ pra produção
robocopy c:\Github\FinOpsNext\frontend\.next `
         \\10.1.12.51\c$\inetpub\finopsnext\frontend\.next `
         /MIR /NFL /NDL /NJH /NJS /NP

# 2) Restart finops-web
Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create `
  -ArgumentList 'C:\inetpub\finopsnext\_restart-web.bat'
```

> ⚠️ Mudou `package.json`? Após o robocopy, rodar `npm install --omit=dev` no servidor (via .bat + WMI) **antes** do restart.

#### Diretrizes do agente (memória persistente)

| Regra | Comportamento |
|-------|---------------|
| **Deploy é responsabilidade do Claude** | Build + cópia para IIS/PM2 + restart sai direto, sem perguntar. |
| **Sempre commitar e pushar ao final** | Após concluir alterações, `git add` + `git commit` + `git push` automáticos. |
| **Freeze de apresentação** | Quando o usuário sinaliza "apresentação" / "freeze": só edita local; aguarda OK explícito antes de subir no `10.1.12.51` / restart PM2 / rodar SP em prod. |
| **Não usar `--no-verify`** | Hooks de git existem por motivo; investigar e corrigir falhas. |
| **Não force-push em `main`** | Cria branch nova se precisar. |

### 2.4 PM2 — como usamos

PM2 é o **único** gerenciador de processo Node em produção. Não há `systemd`, não há Docker, não há Kubernetes — só PM2 rodando como serviço do Windows no `10.1.12.51`.

#### Configuração

- Instalado globalmente: `npm install -g pm2 pm2-windows-startup`
- Roda como **serviço do Windows** (instalado via `pm2-startup install`)
- Processos definidos em `\\10.1.12.51\c$\inetpub\finopsnext\ecosystem.config.js`
- Logs ficam em `C:\Users\<user>\.pm2\logs\` no servidor

#### Comandos canônicos

| Comando | O que faz |
|---------|-----------|
| `pm2 status` | Lista processos (no SSH/RDP do servidor) |
| `pm2 restart finops-api` | Restart backend |
| `pm2 restart finops-web` | Restart frontend |
| `pm2 logs finops-api --lines 100` | Últimas 100 linhas do log |
| `pm2 reload finops-api` | Restart **zero-downtime** (mais lento) |
| `pm2 save` | Persiste lista de processos (após mudar) |

> ⚠️ `pm2 restart finops-api` retorna **exit 0 e silencia o erro** se o nome do processo estiver errado (ex.: `finopsnext-api`). **Sempre conferir o output `[PM2] [...] ✓`** para garantir que o restart aconteceu.

#### Restart remoto sem RDP (chamada do desenvolvedor local)

Como o WMI tem problemas de escape de aspas em paths com espaço (`C:\Program Files\nodejs\node.exe`), o padrão é criar um `.bat` one-shot no servidor e disparar via WMI:

```pwsh
# 1) cria/atualiza o .bat (via UNC)
$bat = @'
@echo off
call pm2 restart finops-api > C:\inetpub\finopsnext\_pm2-restart.log 2>&1
'@
Set-Content -Path '\\10.1.12.51\c$\inetpub\finopsnext\_restart-api.bat' -Value $bat -Encoding ASCII

# 2) executa via WMI
Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create `
  -ArgumentList 'C:\inetpub\finopsnext\_restart-api.bat'

# 3) aguarda e lê o resultado
Start-Sleep -Seconds 8
Get-Content '\\10.1.12.51\c$\inetpub\finopsnext\_pm2-restart.log'
# Esperado: "[PM2] Applying action restartProcessId on app [finops-api](ids: [ 0 ]) ✓"
```

### 2.5 Permissões do agente — o que o Claude pode fazer direto

| Recurso | Permissão | Como |
|---------|-----------|------|
| **Workspace local** | RW total | `c:\Github\FinOpsNext\` |
| **UNC do servidor — backend** | RW (via credenciais do dev) | `\\10.1.12.51\c$\inetpub\finopsnext\backend\` |
| **UNC do servidor — frontend** | RW | `\\10.1.12.51\c$\inetpub\finopsnext\frontend\` |
| **UNC do servidor — Tabulador / APIBrasil** | RW (workspaces secundários) | `\\10.1.12.51\c$\publicações\TabuladorCarrefourIntercambio\`, `\\10.1.12.51\c$\publicações\APIBrasil\` |
| **WMI `Win32_Process.Create`** | Execução remota | `Invoke-WmiMethod -ComputerName 10.1.12.51 ...` |
| **Task Scheduler (`schtasks`)** | Create/Delete/Query | Via WMI: `schtasks /Create /TN ... /TR ... /SC DAILY /ST ... /RU SYSTEM /RL HIGHEST /F` |
| **SQL Server COPC (190)** | DML + DDL + EXEC SP | Via `sqlcmd -U skyticket -d COPC -I` (senha em `$env:SQLCMDPASSWORD`) |
| **SQL Server DB52 (10.1.12.52)** | DML | Mesmo padrão |
| **MySQL SGI** | SELECT (read-only) | Via driver `mysql2/promise` no backend (porta 3306) |
| **PM2 restart** | Sim | Via `.bat` + WMI (como acima) |
| **Git push** | Sim, exceto `--force` em `main` | `git push origin <branch>` |
| **GitHub CLI (`gh`)** | Cria PR, comenta, lê issues | `gh pr create`, `gh issue view` etc. |

#### O que o agente **NÃO** faz sem confirmação explícita do dev

- Operações **destrutivas** em SQL (`DROP TABLE`, `TRUNCATE` em produção, `DELETE` sem WHERE).
- `git push --force` em `main`.
- Mudar `.env` em produção (pode editar, mas comunica antes de copiar).
- Reinstalar dependências (`npm install`) em produção em janela de freeze.
- Restart durante **freeze de apresentação** (memória `feedback_no_deploy_window.md`).

#### Auditoria

Toda alteração em produção fica registrada em **3 lugares**:
1. **Git log** — código.
2. **Resultados_Atualizacao_Log** (COPC) — execuções da SP e ETLs.
3. **PM2 logs** (`C:\Users\<user>\.pm2\logs\`) — runtime do backend/frontend.

### 2.6 Publicar um novo painel Next.js (modelo `bi_rossi`)

Procedimento padrão para subir um novo front Next.js como sub-path de
`datadriven.skytel.tech`, **sem afetar apps existentes** — tudo aditivo: pasta
nova + porta nova + processo PM2 novo + regra de proxy nova.

**Parâmetros do `bi_rossi` (PUBLICADO em 2026-06-16):**

| Item | Valor |
|------|-------|
| Código (build standalone) | `C:\publicações\bi_rossi\` (server.js, .next, node_modules) |
| Pasta do proxy IIS | `C:\publicações\bi_rossi\iis-root\` (só `web.config`) |
| Workspace local | `c:\Github\DW` |
| URL pública | `https://datadriven.skytel.tech/bi_rossi/` ✅ 200 |
| **Porta PM2** | **`3004`** (a 3003 já é do processo `skytriagem`!) |
| Processo PM2 | `bi-rossi-web` |
| App IIS | `path=/bi_rossi` → `C:\publicações\bi_rossi\iis-root`, app pool `datadriven.skytel.tech` |
| `basePath` / `assetPrefix` | `/bi_rossi` |
| Build | Next `output: 'standalone'` (Next 15) |
| Stack | Next.js + TS + Tailwind + Recharts + next-themes |

**Passos (executados):**

1. **`next.config.mjs`:** `output: 'standalone'`, `basePath: '/bi_rossi'`, `assetPrefix: '/bi_rossi'`.
2. `npm run build` → montar bundle: `.next/standalone/` + copiar `.next/static` (e `public/` se houver) para dentro.
3. **Robocopy** do bundle para `\\10.1.12.51\c$\publicações\bi_rossi\` (`/E /NFL /NDL /NJH /NJS /NP`). *(robocopy exit code 1 = sucesso.)*
4. **PM2:** adicionar entrada em `ecosystem.config.js` (`name:'bi-rossi-web'`, `cwd:'C:/publicações/bi_rossi'`, `script:'server.js'`, `env:{NODE_ENV:'production', PORT:'3004'}`), depois `pm2 start ecosystem.config.js --only bi-rossi-web` + `pm2 save` (via `.bat`+WMI). **Sempre fazer backup do `ecosystem.config.js` antes** (ele define o finops também) e usar `--only` para não tocar os outros.
5. **Pasta de proxy + web.config** em `C:\publicações\bi_rossi\iis-root\web.config` (clone do finops: `^$`→`localhost:3004/bi_rossi`, `^(.+)`→`localhost:3004/bi_rossi/{R:1}`; preserva o prefixo `/bi_rossi`).
6. **IIS application** isolada (não toca o site root nem o finops):
   `appcmd add app /site.name:"datadriven.skytel.tech" /path:/bi_rossi /physicalPath:"C:\publicações\bi_rossi\iis-root"`.
7. **Smoke test:** `https://datadriven.skytel.tech/bi_rossi/` → 200, assets `/bi_rossi/_next/...` → 200, e finops segue 200.

> ⚠️ **GOTCHA crítico — acento no path (`publicações` tem `ç`/`õ`):** `appcmd` é
> executado por um `.bat` lido pelo `cmd` em **code page OEM**. Se o `.bat` for salvo
> em UTF-8, o `physicalPath` é gravado **corrompido** (`C:\publica├º├Áes\...`) → a app
> dá **HTTP 500.19** (win32 3 = "path not found"). **Solução:** no `.bat`, usar
> `chcp 65001 >nul` no topo e salvar o arquivo em **UTF-8 sem BOM** — aí os acentos
> chegam corretos ao `appcmd`. Conferir sempre com `appcmd list vdir ".../bi_rossi/"`.

> ⚠️ **Antes de escolher a porta**, conferir o que já está em uso. **O `ecosystem.config.js`
> NÃO reflete todos os processos** — há apps iniciados ad-hoc (ex.: `cyber-risk-web` na **3006**,
> `skytriagem` na **3003**). Conferir de verdade no servidor com
> `netstat -ano | findstr LISTENING | findstr ":300 :301"` (via .bat + WMI).
> Ocupadas em 2026-06-22: 3000/3001 (finops), 3002 (api-brasil), 3003 (skytriagem),
> 3004 (bi-rossi), 3005 (monitor-bi), **3006 (cyber-risk-web)**. `panel-web` ficou na **3007**.

> **Status (2026-06-16):** `bi_rossi` (contact center · dados Gold mockados, 3 temas,
> filtros dinâmicos) **PUBLICADO e respondendo 200** em `https://datadriven.skytel.tech/bi_rossi/`.
> Próximas evoluções (futuro): ligar BigQuery real + IA (Gemini/Claude) — ver workspace
> `c:\Github\DW` e seu README.

**Parâmetros do `panel` (PUBLICADO em 2026-06-22):** evolução do `bi_rossi` com **BigQuery real**
(camada Gold `py_dev_gold.fct_rossi_inconcert_calls`) + vistas Torre/Seguimiento/WFM.

| Item | Valor |
|------|-------|
| Código (build standalone) | `C:\publicações\panel\` |
| Pasta do proxy IIS | `C:\publicações\panel\iis-root\` (só `web.config` → `localhost:3007/panel`) |
| Workspace local | `c:\Github\panel` |
| URL pública | `https://datadriven.skytel.tech/panel/` ✅ 200 |
| **Porta PM2** | **`3007`** |
| Processo PM2 | `panel-web` |
| App IIS | `path=/panel` → `C:\publicações\panel\iis-root`, app pool `datadriven.skytel.tech` |
| `basePath`/`assetPrefix` | `/panel` |
| **Credencial BigQuery (STOPGAP)** | ADC de usuário (`renato.silva`) copiado p/ `C:\publicações\panel\.gcp\adc.json`, referenciado em `GOOGLE_APPLICATION_CREDENTIALS` no `ecosystem.config.js`. ⚠️ **Substituir pela Service Account read-only** assim que o time PY/Merovingian criar (renato não tem `iam.serviceAccounts.create` em `skytel-dwh-py-dev`). |
| Redeploy | `npm run build` → copiar `.next/static` p/ dentro do `.next/standalone/` → robocopy p/ `C:\publicações\panel\` → `_restart-panel.bat` via WMI |

> ⚠️ **GOTCHA do `.bat` de `appcmd`:** além do `chcp 65001` + UTF-8 sem BOM (acento em
> "publicações"), **não usar indireção de variável** (`set APPCMD=...` + `"%APPCMD%"`) — com
> as quebras de linha LF dos arquivos gerados, isso falha. Inline o caminho completo
> `%windir%\system32\inetsrv\appcmd.exe`.

---

## 3. Variáveis de ambiente

### 3.1 Local (`backend/.env`)

```dotenv
# Google OAuth (login)
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_CALLBACK_URL=https://datadriven.skytel.tech/finopsnext/api/auth/google/callback

# JWT
JWT_SECRET=...

# SQL Server COPC (principal)
DB_HOST=190.104.179.118
DB_PORT=1433
DB_USERNAME=skyticket
DB_PASSWORD=__REDACTED_VER_ENV__
DB_DATABASE=COPC

# SQL Server DB52 (EVA reports)
DB_HOST52=10.1.12.52
DB_PORT52=1433
DB_USERNAME52=sa
DB_PASSWORD52=__REDACTED_VER_ENV__
DB_DATABASE52=eva_reports

# MySQL SGI (RH)
DB_HOST_SGI=35.237.109.140
DB_PORT_SGI=3306
DB_USERNAME_SGI=renato.silva
DB_PASSWORD_SGI=__REDACTED_VER_ENV__
DB_DATABASE_SGI=rh_skytel

PORT=3000
FRONTEND_URL=https://datadriven.skytel.tech/finopsnext

# Anthropic Claude (Haiku 4.5)
ANTHROPIC_API_KEY=sk-ant-api03-...

ALLOWED_DOMAINS=skytel.com.br,skytel.com.py,skytel.com.uy,skytel.com.ar
```

> **Importante:** `.env` em produção (`\\10.1.12.51\c$\inetpub\finopsnext\backend\.env`) **precisa** estar atualizado **antes do restart**. Mudar variável e esquecer de copiar para o servidor → ETL quebra com `ECONNREFUSED`.

---

## 4. Automação ETL (cronograma diário)

| Horário (ART) | O que roda | Onde |
|---------------|-----------|------|
| 03:00 | `sp_AtualizarResultadosOperacao` (22 blocos) | SQL Agent no `190.104.179.118` |
| 03:30 | ETL DB52 → COPC (EVA Atendimentos/Pausas/Logueo) | Task Scheduler `10.1.12.51` |
| 03:45 | ETL SGI Vacaciones (popula `HC_Vacaciones`) | Task Scheduler `FinOpsNext-ETL-SGI-Vacaciones` |
| 03:50 | ETL SGI HC Activos (popula `HC_Ativos` AR/PY/UY/RD) | Task Scheduler `FinOpsNext-ETL-SGI-HCActivos` |

**Padrão `.bat` para Task Scheduler (todos usam):**
```bat
@echo off
cd /d C:\inetpub\finopsnext\backend
"C:\Program Files\nodejs\node.exe" dist\<script>-daily.js
```

> Por que `node.exe` absoluto: SYSTEM **não** tem `node` no PATH.

**Padrão CLI standalone (NestFactory):**
```ts
// dist/<script>-daily.js
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { EtlService } from './etl/etl.service';

async function run() {
  const ctx = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'error', 'warn'] });
  try {
    const etl = ctx.get(EtlService);
    const r = await etl.<metodo>();  // sem args = mes corrente + anterior
    console.log('OK:', JSON.stringify(r));
  } catch (e: any) {
    console.error('ERRO:', e?.message ?? e);
    process.exitCode = 1;
  } finally {
    await ctx.close();
  }
}
run();
```

---

## 5. Padrões obrigatórios do FinOpsNext

### 5.1 Normalização de nomes
- **Cliente** e **País**: SEMPRE `UPPER` sem acentos/cedilhas em todas as tabelas (FR/RO/Custos/Presupuesto).
  - Ex.: `LEO MADEIRAS` (não `Léo`), `CARREFOUR PREVENCAO`, `NATURA ARGENTINA`.
- **Rateio 1/K**: quando uma pessoa cobre N clientes, cada cliente recebe `1/N` em campos como `HC_Vacaciones`/`HC_Ativos`. **Use `CAST(@0 AS DECIMAL(18,5))`** no UPDATE — passar `0.333` como JS number → driver mssql converte para `0` (INT).
- **TypeORM `synchronize=true`** dropa colunas que existem no DB mas faltam na entity. Sempre declarar a coluna na entity **antes** do ALTER TABLE no SQL.
- **Entity nova** precisa registrar em `app.module.ts → TypeOrmModule.forRootAsync → entities:[]` — não basta `forFeature()` no module próprio.

### 5.2 Mexer em Resultados_Operacion
- **Bloquear cliente**: insere em `dbo.ClientesSemOperacao` E deleta de `Resultados_Operacion`. **Não** virar N/A.
- **Marcar N/A campo específico**: usa `dbo.TablaNAConfig (Pais, Cliente, Campo)`.

### 5.3 SQL anti-patterns
- **NÃO** usar `FORMAT()` + `CONCAT()` dentro de JOIN — query cai de 30s pra 20min. Prefira CTE com colunas tipadas + JOIN limpo.

### 5.4 Middleware Next.js
- Assets públicos novos (logos, fontes, etc.) precisam entrar na **whitelist do matcher** de `middleware.ts`, senão IIS retorna `307 redirect` pré-login.

---

## 6. Modelo Claude / IA

- **Provider:** Anthropic
- **Modelo:** `claude-haiku-4-5-20251001` (rápido e barato)
- **Features ativas:** tool use, prompt caching, retry exponencial em 429
- **Variável:** `ANTHROPIC_API_KEY` no `.env`
- **Idioma do output:** segue `localStorage.fnx-lang` (es/en/pt) — frontend traduz automaticamente quando o usuário troca idioma. Histórico (`analisis_historico.lang`) guarda idioma original; troca dispara auto-tradução cacheada por `(analiseId|lang)`.

---

## 7. Cheat-sheet — comandos úteis

```pwsh
# 1) Testar query no COPC
$env:SQLCMDPASSWORD = '__REDACTED_VER_ENV__'
sqlcmd -S "190.104.179.118,1433" -U skyticket -d COPC -I -Q "SELECT TOP 5 * FROM Resultados_Operacion ORDER BY Mes DESC"

# 2) Build + deploy backend
cd c:\Github\FinOpsNext\backend
npm run build
robocopy dist \\10.1.12.51\c$\inetpub\finopsnext\backend\dist /MIR /NFL /NDL /NJH /NJS /NP

# 3) Restart finops-api remoto (via .bat one-shot)
Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create `
  -ArgumentList 'C:\inetpub\finopsnext\_restart-api.bat'

# 4) Rodar ETL adhoc no servidor (sem deploy)
# (copiar dist alterado primeiro, depois)
Invoke-WmiMethod -ComputerName 10.1.12.51 -Class Win32_Process -Name Create `
  -ArgumentList 'C:\inetpub\finopsnext\backend\etl-sgi-hc-activos-daily.bat'

# 5) Ver logs recentes da SP
sqlcmd -S "190.104.179.118,1433" -U skyticket -d COPC -I -Q "
SELECT TOP 20 ExecutadoEm, Bloco, FilasAfetadas, LEFT(ISNULL(Erro,''),100) AS Erro
FROM Resultados_Atualizacao_Log ORDER BY ExecutadoEm DESC"
```

---

## 8. Estrutura do repositório

```
FinOpsNext/
├── backend/                    # NestJS
│   ├── src/
│   │   ├── app.module.ts       # registrar entities NOVAS aqui
│   │   ├── etl/                # serviços ETL (DB52 + SGI)
│   │   ├── resultados/         # entity Resultados_Operacion
│   │   ├── facturacion/        # entity Facturacion_Real
│   │   ├── analisis/           # IA + histórico
│   │   └── etl-sgi-*-daily.ts  # scripts CLI (Task Scheduler)
│   └── .env
├── frontend/                   # Next.js 14 (app router)
│   └── src/app/(app)/dashboard2/page.tsx   # Tabla + Glossario + Alertas
├── sql/                        # scripts ad-hoc / migrações
└── INFRA-REFERENCIA.md         # este arquivo
```

---

## 9. Segurança

- **NUNCA commitar `.env`** — está no `.gitignore`.
- **Senhas de banco neste documento** são para uso interno (rede SkyTel). Não publicar repositório como público.
- **API key Anthropic** rotaciona se vazar — recriar em console.anthropic.com.
