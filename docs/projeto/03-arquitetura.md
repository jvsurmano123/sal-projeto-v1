# 03 — Arquitetura

> Este documento descreve **como o app funciona por dentro**: fluxo de dados, gerenciamento de
> estado, offline/outbox/sincronização, PWA e autenticação. Fontes principais: `src/App.tsx`,
> `src/main.tsx`, `src/lib/**`, `src/hooks/**`, `src/features/auth/**`, `docs/arquitetura.md`,
> `docs/outbox/README.md` e `src/sw.ts`.

## 1. Visão geral

O app é uma **SPA React** que fala direto com o **Supabase** (REST/PostgREST + RPC) — não há servidor
próprio nem Edge Functions (`docs/arquitetura.md:24`). Para funcionar no campo sem sinal, ele mantém
**uma cópia local dos dados de campo** (Dexie/IndexedDB) e uma **fila de escrita offline** (outbox).

```mermaid
flowchart TB
  subgraph Aparelho["Aparelho (PWA instalável)"]
    UI["React SPA<br/>src/App.tsx, features/*"]
    DX[("Dexie 'sal-campo'<br/>src/lib/bancoLocal.ts")]
    OB[("Outbox<br/>src/lib/outbox")]
    IDB[("idb-keyval<br/>CacheEngine / usuário local")]
    SW["Service worker<br/>src/sw.ts"]
  end
  subgraph Nuvem["Supabase (projeto de produção/staging)"]
    REST["PostgREST + RPC"]
    PG[("Postgres + RLS")]
  end
  UI -->|"leitura online"| REST
  REST --> PG
  REST -->|"RPC pacote_de_campo"| DX
  UI -->|"leitura offline (local)"| DX
  UI -->|"toda escrita"| OB
  OB -->|"executor por tipo (idempotente)"| REST
  OB -->|"efeito otimista"| DX
  UI -.-> IDB
  SW -.->|"precache / assets (Supabase NÃO passa aqui)"| UI
```

## 2. Fluxo de dados front → Supabase

Há **três caminhos** de leitura/escrita:

1. **Leitura online** — hooks de dados chamam o Supabase REST/PostgREST diretamente
   (`src/hooks/useOfflineData.ts:116-142`), paginando com `buscarTodasAsPaginas` para não perder
   linhas além do limite de 1000 do PostgREST (`src/lib/buscarTodasAsPaginas.ts`).
2. **Leitura offline** — quando o servidor falha ou o aparelho está offline, `useOfflineData` (com a
   opção `local`) lê do **banco local** Dexie (`src/lib/bancoLocal.ts`), pelo escopo
   `fazenda:usuário` (`src/lib/gestaoLocal.ts`, `src/hooks/useBancoLocal.ts`). As telas de campo leem
   **exclusivamente** do banco local (`src/features/field/services/dadosCampo.ts:64-75`).
3. **Escrita** — toda escrita relevante vira um **item da outbox** gravado no aparelho antes do envio
   (`src/lib/outbox/index.ts:61-67`). A outbox envia por tipo, com **idempotência**.

O diagrama oficial do repo (`docs/arquitetura.md:63-72`) resume:

```
UI → (leitura online) SB[(Supabase REST/RPC)]
SB → (RPC pacote_de_campo) PK[Pacote de campo] → DX[(Dexie: sal-campo)]
UI → (leitura offline) DX
UI → (toda escrita) OB[Outbox no Dexie] → (executor por tipo, idempotente) SB
OB → (efeito otimista) DX
```

### Exemplo de leitura com fallback

```mermaid
sequenceDiagram
  participant Tela
  participant useOfflineData
  participant Supabase
  participant Dexie
  Tela->>useOfflineData: pede dados (com opção local)
  useOfflineData->>Supabase: REST/PostgREST (paginado)
  alt servidor ok
    Supabase-->>useOfflineData: linhas
  else offline / erro de rede
    useOfflineData->>Dexie: lê do pacote de campo (escopo farm:user)
    Dexie-->>useOfflineData: linhas locais
  end
  useOfflineData-->>Tela: dados + estado (fonte: online | local)
```

## 3. Gerenciamento de estado

**Não há Redux nem Zustand.** O estado de dados vem de:

- `useOfflineData` — dados com cache + fallback local;
- `useLiveQuery` do Dexie via hooks `useTabelaLocal` / `useMetaPacote`
  (`src/hooks/useBancoLocal.ts`);
- `useSyncExternalStore` para **stores de módulo** (pacote de campo, service worker, sessão);
- `useReducer` local (ex.: `useTransferWizard`) e `useState`/`useMemo` nas telas.

Stores de módulo (fora do React):

- `src/lib/pacoteDeCampo.ts` — estado de download do pacote;
- `src/lib/atualizacaoPwa.ts`, `src/lib/estadoServiceWorker.ts` — estado de atualização e do SW;
- `src/lib/outbox` — instância única da fila.

Tema via **React Context** (`src/contexts/ThemeContext.tsx`), persistido em `localStorage`.

## 4. Offline, outbox e sincronização

Esta é a parte mais importante da arquitetura. Três peças se combinam: o **banco local**, o **pacote
de campo** e a **outbox**.

### 4.1 Banco local (`sal-campo`)

Definido em `src/lib/bancoLocal.ts`:

- Dexie com **três versões de esquema** (`version(1)`, `version(2)` adiciona fabricação/estoque,
  `version(3)` adiciona plano tático — `src/lib/bancoLocal.ts:247-286`).
- Chave primária composta `[escopo+id]`.
- Tabelas do pacote (constante `TABELAS_DO_PACOTE`): `farms, lots, pastures, retiros, supplements,
  breeds, profiles, retiro_capatazes, distribuicoes, mortes, nascimentos, transferencias,
  pastos_disponiveis, pasture_assessments, confinement_data, replacement_data, supplement_ingredients,
  supplement_formulas, supplement_batches, supplement_batch_ingredients, estoque_movimentos,
  sistemas_terminacao, entradas_planejadas` — mais `outbox`, `outbox_meta`, `kv`, `meta`.
- **Escopo = `<farmId>:<userId>`** (`escopoDe`, `src/lib/bancoLocal.ts:51-54`): isolamento total entre
  usuários/fazendas no mesmo aparelho.
- **Gravação atômica**: `gravarPacote` valida (`validarPacote`) e troca todos os conjuntos numa
  transação Dexie; se algo falhar, **nada muda** (`src/lib/bancoLocal.ts:547-603`).
- **Recusa "pacote suspeito"** (pacote vazio substituindo um pacote bom) via
  `conferirPacoteNaoSuspeito` (`src/lib/bancoLocal.ts:497-517`), com tolerância de 30 dias
  (`IDADE_MAXIMA_PACOTE_PROTEGIDO_MS`).
- **Reaplicação de efeitos otimistas** dentro da transação do pacote
  (`definirReaplicadorOtimista`, chamado por `criarReaplicadorDoPacote` em `src/lib/outbox/ligar.ts:70-76`).

### 4.2 Pacote de campo

Definido em `src/lib/pacoteDeCampo.ts`:

- Baixa a RPC `pacote_de_campo(p_farm_id)`, com **timeout de 90 s** (`TIMEOUT_RPC_PACOTE_MS`).
- **Gatilhos**: migração do cache antigo, abertura/login, evento `online`, `visibilitychange` (se o
  pacote tem mais de 1 h — `IDADE_MAXIMA_AO_VOLTAR_MS`), `app:data-synced` e `app:sessao-pronta`
  (`iniciarAtualizacaoAutomatica`, `src/lib/pacoteDeCampo.ts:273-341`).
- **Uma execução por escopo**; chamadas concorrentes compartilham a mesma promessa
  (`src/lib/pacoteDeCampo.ts:201-244`).
- **Migração do cache antigo** (idb-keyval → banco local): `src/lib/migrarCacheAntigo.ts` monta um
  pacote parcial `origem: 'cache-antigo'` a partir das chaves `cache_*`.

### 4.3 CacheEngine (cache antigo)

`src/lib/CacheEngine.ts` — cache chave/valor no idb-keyval (`cache_<chave>`), usado por telas que
ainda **não migraram** para o banco local (ex.: perfil `profile_<id>`, cochos/reservatórios):

- hoje **sem expiração** (`ttl` ignorado na leitura); `isDataStale` só responde pela idade;
- LRU quando `maxEntries` é passado; entradas com prefixo `campo_` são **protegidas** do LRU;
- monitor de cota a cada 5 min (`startQuotaMonitor`) e auto-cleanup a cada 30 min
  (`startAutoCleanup`), que hoje só avisa em `cache:quota-warning` ao passar de ≥ 80% de uso.

### 4.4 Outbox (fila de escrita offline)

Documentação detalhada: `docs/outbox/README.md`. Implementação: `src/lib/outbox/`.

- **Tipos de operação** (`src/lib/outbox/tipos.ts:22-36`): `abastecimento`, `transferencia`, `morte`,
  `nascimento`, `nascimento_reverter`, `lote_criar`, `lote_editar`, `lote_ajustar_quantidade`,
  `lote_excluir`, `suplemento`, `batida`, `confinamento`, `reposicao`.
- **Estrutura do item**: `id` (uuid — **também a chave de idempotência**), `seq` (FIFO global),
  `tipo`, `payload`, `estado` (`pendente | enviando | falhou`), `tentativas`, `proximaTentativa`,
  `erro`, `dependeDe`, `cria`, `usa`, `criadoEm`, `usuarioId`, `farmId`.
- **Executores** (um por grupo de tipos): `src/lib/outbox/executores/{campoETransferencia, rebanho,
  suplementosConfinamentoReposicao}.ts`.
- **Classificação de erro**: `classificarErroOutbox` (`src/lib/outbox/classificacao.ts:183-188`)
  devolve `sem-sessao`, `sem-rede`, `temporario` ou `permanente`.
- **Backoff**: 30 s × 2ⁿ, teto de 30 min, jitter de 10%, máximo de 8 tentativas temporárias
  (`src/lib/outbox/constantes.ts:11-21`).
- **Disparos**: evento `online`, `visibilitychange`, a cada 60 s com app visível, ao enfileirar e
  quando o backoff vence. **Uma aba por vez** via `navigator.locks`; sincronização entre abas por
  `BroadcastChannel('outbox')` (`src/lib/outbox/index.ts`).
- **Efeito otimista**: gravado no banco local com marcas `_pendentes`, `_desfazer`, `_removido`,
  `_otimista`, `_aplicado`, `_estoqueNegativo` (`src/lib/outbox/otimista.ts`).
- **Fila escopada por identidade**: itens de outra identidade ficam **congelados**
  (`definirIdentidadeOutbox`; `src/lib/outbox/index.ts:185-188`).
- **Migração de filas antigas** (idb-keyval e banco `maxima_outbox`): `src/lib/outbox/migracao/**`.
- **Limites**: 5000 itens (`LIMITE_OUTBOX`), aviso a partir de 500 (`AVISO_OUTBOX`), mínimo de ~1 MB
  livre para enfileirar (`ESPACO_MINIMO_BYTES`).

### 4.5 Sincronização: sessão pronta

`src/lib/sessaoPronta.ts` garante um **access token válido antes de sincronizar**: pinga o Supabase
(`temInternetDeVerdade`), renova o token se faltar < 60 s (`MARGEM_RENOVACAO_MS`) e dispara
`app:sessao-pronta` só quando o estado muda.

### 4.6 Fluxo de uma escrita offline

```mermaid
sequenceDiagram
  participant Usuário
  participant Tela
  participant Outbox
  participant Dexie as Banco local sal-campo
  participant Supabase
  Usuário->>Tela: registra abastecimento (ex.)
  Tela->>Outbox: enfileira item (id = idempotência)
  Outbox->>Dexie: grava item (estado=pendente)
  Outbox->>Dexie: aplica efeito otimista (_otimista/_pendentes)
  Note over Outbox,Supabase: sem rede — aguarda gatilho
  Supabase-->>Outbox: evento 'online' / backoff / 60s
  Outbox->>Supabase: executor do tipo envia (RPC/REST)
  alt sucesso
    Supabase-->>Outbox: ok
    Outbox->>Dexie: remove item, confirma efeito
  else erro temporário
    Supabase-->>Outbox: erro
    Outbox->>Dexie: estado=falhou, proximaTentativa (backoff)
  else erro permanente
    Outbox->>Dexie: estado=falhou (aparece em /pendencias)
  end
```

## 5. PWA

### 5.1 Service worker

`src/sw.ts` usa `injectManifest` + Workbox:

- **Navegação**: serve o `index.html` do precache (`createHandlerBoundToURL('/index.html')`),
  funcionando offline em qualquer rota; o catch handler devolve o `index.html` para documentos.
- **Supabase NÃO passa pelo SW** — decisão explícita (`src/sw.ts:10-13`).
- **Estratégias**: fontes Google `CacheFirst` 365 dias; imagens locais `StaleWhileRevalidate` 30 dias;
  tiles OSM/Leaflet `CacheFirst` 30 dias/500 entradas; Leaflet CDN `CacheFirst` 90 dias.
- No `activate`, apaga caches obsoletos (`supabase-api-cache`, `pages-cache`) e faz `clients.claim()`.
- Mensagem `SKIP_WAITING` para trocar de versão.

### 5.2 Atualização (`registerType: 'prompt'`)

Arquivos: `src/lib/atualizacaoPwa.ts`, `src/lib/politicaAtualizacao.ts`, `src/lib/podeAtualizar.ts`,
`src/components/PWAUpdateToast.tsx`.

- O aviso aparece **sempre** que há versão nova; a troca "livre" só quando não há pendências
  (`aguardando === 0`).
- **Escalonamento**: versão esperando > 7 dias (`PRAZO_ATUALIZACAO_MS`) ou aviso dispensado 3 vezes
  (`MAX_DISPENSAS`) é aplicada na **próxima abertura**, com `role=alertdialog` bloqueante.
- Verificação a cada 1 h e ao voltar para a frente/ao voltar a internet (`agendarVerificacoes`), com
  intervalo mínimo de 5 min entre verificações.

### 5.3 Armazenamento e estado do SW

- `src/lib/instalacaoPwa.ts`, `src/components/AvisoArmazenamento.tsx`: pede
  `navigator.storage.persist()`; avisa sobre instalação, iOS (dados somem após 7 dias sem uso) e
  persistência negada; alerta de espaço ≥ 80% (`LIMITE_AVISO_ESPACO`).
- `src/lib/estadoServiceWorker.ts`, `src/components/AvisoServiceWorker.tsx`,
  `src/components/EstadoOfflineDoApp.tsx`: estados `verificando | ativo | nao-instalado | erro |
  sem-suporte`; guarda até 5 erros (`sal:erros-sw`); prazo de 15 s para ativação.

## 6. Autenticação, sessão e papéis

### 6.1 Cliente Supabase

`src/lib/supabase.ts` cria o cliente com `fetchComTimeout`; `src/lib/supabaseConfig.ts` valida o
formato (host `*.supabase.co` ou `localhost`) e **recusa** chave `service_role`/`sb_secret_`.

### 6.2 `useAuth` — peça central

`src/features/auth/hooks/useAuth.ts` (529 linhas):

1. Na abertura lê o **usuário local** (`src/features/auth/usuarioLocal.ts`, idb-keyval
   `usuario_local`) e **libera o app na hora**, offline; o online roda em segundo plano.
2. Só **apaga dados** quando o supabase-js emite `SIGNED_OUT` ou `getSession()` devolve erro **não
   retryable** (`deslogar(true)` → `encerrarSessaoLocal`). Erro de rede **mantém** o usuário local.
3. Se a sessão some do `localStorage` mas há cópia local, tenta restaurar (`recuperarSessao.ts`,
   `setSession` com os tokens da cópia).
4. Perfil revalidado pelo menos a cada 24 h (`REVALIDAR_PERFIL_A_CADA_MS`), conferido a cada 30 min e
   ao voltar ao app; **rebaixamento de cargo vale na hora**.
5. **Prazo da sessão local**: ≤ 7 dias normal; 7–30 dias `expirado` (tela `SessaoExpirada`);
   > 30 dias apaga dados (`src/features/auth/usuarioLocal.ts:46-77`; `docs/auth/sessao-local.md`).

O **perfil** busca `profiles` com `retiro_capatazes(retiro_id)` para montar `retiro_ids`
(`useAuth.ts:83-108`). `GET` do perfil funciona; `PATCH` é permitido só de `full_name` e
`theme_preference` (política de RLS).

### 6.3 Guard de rotas

`src/features/auth/components/RequireRole.tsx` + a tabela `PAPEIS_POR_ROTA`
(`src/features/auth/permissoes.ts:57-76`). Rotas filhas herdam a permissão da rota pai
(`permissoes.ts:79-89`). **Rota desconhecida → só admin.**

### 6.4 Ciclo de sessão

```mermaid
stateDiagram-v2
  [*] --> OfflineLocal: abertura (lê usuario_local)
  OfflineLocal --> Online: valida em segundo plano
  Online --> Online: revalida perfil (24h)
  OfflineLocal --> Expirado: 7–30 dias sem validar
  Expirado --> Online: internet volta (SessaoExpirada)
  OfflineLocal --> Apagado: > 30 dias
  Online --> Apagado: SIGNED_OUT / erro não retryable
  Apagado --> [*]: volta ao login
```

### 6.5 Convites e logout

- **Convites**: `src/features/auth/services/conviteService.ts`, rota `/convite/:token`; o vínculo
  real acontece no banco pelas RPCs `aceitar_convite`/`criar_fazenda` ou pelo trigger
  `handle_new_user`.
- **Logout** (`src/features/auth/encerrarSessaoLocal.ts`): congela a outbox, apaga dados locais
  (`limparDadosLocais`), apaga o usuário local e libera novo login (`aguardarEncerramento`).
  `suspenderSessaoLocal` (logout automático) **não** apaga dados, só os tokens.

## 7. Bootstrap

`src/main.tsx` monta o app; `src/App.tsx` define as rotas, aplica o guard de papel e **liga a outbox e
o pacote de campo** (atualização automática). O menu da sidebar/`BottomNav` é **gerado a partir de
`PAPEIS_POR_ROTA`** (`src/features/layout/AppLayout.tsx`), garantindo que o usuário só veja o que
pode acessar.
