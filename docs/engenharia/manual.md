# Manual de engenharia · Central Máxima

> **Consulta. Em modo entrega, vale [`regras-essenciais.md`](regras-essenciais.md)** (D-1024, D-1025, 10/12/2026), que é a única leitura obrigatória. Quando este manual disser o contrário, vale o resumo. Continuam valendo as regras de segurança (seção 14), de migration e banco (seção 6) e de CI (seção 9). Ficam suspensas ou viram boa prática as regras marcadas no texto: ENG-004, ENG-113 a ENG-115, ENG-135 (em parte), ENG-140 (em parte), ENG-145, ENG-146, ENG-160 a ENG-167, ENG-223 (em parte) e ENG-234.
>
> Dono: @jvsurmano123 · Versão 1.5 · 10/12/2026 (modo entrega: a D-1025 suspende as regras que travam a entrega; a 1.4 aplicou as D-1017 e D-1018; a 1.3 trouxe as regras da auditoria por amostra) · Status: **em vigor** (pontos decididos pelo dono em 01/12/2026, seção 18; aprovações delegadas ao coordenador pela D-924)
> Vale para **todo código novo da Central** (pacotes `packages/*`, `apps/central`, `supabase/functions`, migrations do schema `central`), escrito por agentes ou por pessoas. No código legado (o app atual em `src/`) vale a **regra do escoteiro** (D-735): o arquivo que for alterado sai mais limpo do que entrou; o resto é desligado no dia D.
> Base: [`AGENTS.md`](../../AGENTS.md), [`DESIGN.md`](../../DESIGN.md), [`GLOSSARY.md`](../../GLOSSARY.md), [ADR 0005](../adr/0005-central-maxima-reconstrucao-no-monorepo.md) a [ADR 0010](../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md), registro de decisões no Traycer (seção 27, D-724, D-736, D-800, D-844), modelo de dados (as migrations em `supabase/migrations`) e inventário de telas (no Traycer).
> Checklist para colar no PR: [`checklist-revisao.md`](checklist-revisao.md).

---

## Como ler este manual

- Cada regra tem um código **`ENG-xxx`**, para citar em PRs, revisões e commits (ex.: "fere ENG-031").
- Cada regra segue o formato **Regra → Por quê → Como verificar**. "Como verificar" diz **quem pega o erro**: o compilador (`tsc`), o lint, um teste, um passo do CI ou o checklist de revisão.
- Os códigos **nunca são renumerados**. Regra nova recebe o próximo número livre da seção; quando a faixa da seção está cheia, recebe o próximo número livre a partir de **ENG-210** (é o caso das regras de camadas, SOLID e código limpo). Regra revogada fica riscada com a data e o motivo.
- **A arquitetura do código** (camadas, portas, adaptadores, composição, SOLID e DDD tático) está na [ADR 0010](../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md), com o **exemplo completo que serve de molde**; as regras verificáveis estão nas seções [2.3](#23-camadas-portas-e-adaptadores-adr-0010), [2.4](#24-solid-como-pergunta-de-revisão) e [4.1](#41-código-limpo).
- **O código não tem comentários** (ENG-199, D-900). Os exemplos deste manual também não. O porquê vai no nome do teste, no commit, no PR, nas ADRs e no registro de decisões.
- Quando uma regra depende de uma ferramenta que **ainda não existe** no repositório, ela aparece marcada como **(alvo)**. A tabela da [seção 9](#9-qualidade-contínua-no-ci) mostra o que já existe hoje e o que falta criar. Até a ferramenta existir, a regra vale pelo checklist de revisão.
- Uma regra deste manual **não passa por cima** de uma decisão D-xxx ou de uma ADR. Os pontos de atrito foram decididos pelo dono em 01/12/2026 e estão registrados na [seção 18 · Pontos para o dono](#18-pontos-para-o-dono).
- Para mudar uma regra: PR que altera este arquivo, com o motivo, aprovado pelo coordenador (D-924).

### Ordem das fontes da verdade

| Assunto | Fonte da verdade | Depois |
|---|---|---|
| O que o produto faz | Registro de decisões (D-xxx) | Specs, inventário de telas |
| Como a arquitetura funciona | ADRs | Este manual |
| Como as telas ficam (visual) | **`DESIGN.md`** e tokens em `src/index.css` (D-1024) | Prancheta do Paper, quando existir, como referência |
| Nomes das coisas | `GLOSSARY.md` | Código, banco, telas |
| Como o código é escrito | **Este manual** | `AGENTS.md`, configs de lint e CI |

---

## Sumário

1. [Princípios](#1-princípios) · ENG-001 a ENG-006
2. [Arquitetura: camadas, portas e pastas](#2-arquitetura-camadas-portas-e-pastas) · ENG-010 a ENG-019 · camadas e portas ENG-210 a ENG-220 · SOLID ENG-221 a ENG-225
3. [Domínio](#3-domínio) · ENG-020 a ENG-031
4. [TypeScript e código limpo](#4-typescript-e-código-limpo) · ENG-035 a ENG-044 · código limpo ENG-226 a ENG-233
5. [React e UI](#5-react-e-ui) · ENG-050 a ENG-062
6. [Dados e Supabase](#6-dados-e-supabase) · ENG-070 a ENG-083
7. [Offline](#7-offline) · ENG-090 a ENG-098
8. [Testes](#8-testes) · ENG-100 a ENG-115
9. [Qualidade contínua no CI](#9-qualidade-contínua-no-ci) · ENG-120 a ENG-124
10. [Git e PR](#10-git-e-pr) · ENG-130 a ENG-139 · revisão pela decisão ENG-234
11. [Definição de Pronto](#11-definição-de-pronto-dod) · ENG-140 a ENG-146
12. [Observabilidade e erros](#12-observabilidade-e-erros) · ENG-150 a ENG-156
13. [Fluxo design → código](#13-fluxo-design--código) · ENG-160 a ENG-168
14. [Segurança e LGPD](#14-segurança-e-lgpd) · ENG-170 a ENG-180
15. [Desempenho](#15-desempenho) · ENG-185 a ENG-192
16. [Documentação viva](#16-documentação-viva) · ENG-195 a ENG-200
17. [Dependências](#17-dependências) · ENG-205 a ENG-209
18. [Pontos para o dono](#18-pontos-para-o-dono)
19. [Índice das regras](#19-índice-das-regras)

---

## 1. Princípios

**ENG-001 · Simples primeiro (KISS/YAGNI).** Escreva o código mais simples que cumpre a decisão D-xxx de hoje. Nada de abstração "para o futuro", camada genérica com um só uso, opção de configuração que ninguém pediu ou biblioteca nova para o que cabe em poucas linhas.
- Por quê: o dono revisa tudo (D-800); código simples se revisa rápido e erra menos.
- Como verificar: revisão. Pergunta obrigatória do revisor: "existe uma decisão ou tela que exige isso hoje?". Abstração com um único uso é devolvida (as portas de plataforma, que sempre têm a versão de teste, seguem ENG-217 e ENG-218). `knip` **(alvo)** acusa exportações e arquivos sem uso.

**ENG-002 · Uma fonte da verdade.** Cada regra de negócio, cálculo, permissão, token visual, tipo do banco e termo existe em **um lugar só**: regra e cálculo no núcleo (D-704), permissão na função única de autorização (D-714), visual no Paper e em `src/index.css`, tipos do banco gerados (D-731), termos no `GLOSSARY.md`. O resto **importa** ou **gera** a partir dessa fonte; nunca copia.
- Por quê: a mesma regra roda em cinco portas (telas, offline, API, MCP, IA; ADR 0006). Cópia diverge.
- Como verificar: lint de importação (ENG-012) impede regra fora do núcleo; CI compara tipos gerados (ENG-076); revisão recusa constante, cálculo ou cor duplicados. `jscpd` **(alvo)** acusa blocos copiados acima de 30 linhas.

**ENG-003 · Linguagem ubíqua: o glossário vale no código.** Nomes de tipos, funções, variáveis, tabelas, colunas, eventos, rotas e textos de tela usam os termos do `GLOSSARY.md`, em português. Os termos marcados como _Evite_ no glossário não aparecem no código novo. Termo novo entra no glossário **no mesmo PR** que o usa (ENG-196).
- Por quê: o dono, os consultores e os agentes falam a mesma língua; "Distribuição" × "Entrega" (D-403) não pode virar sinônimo no código.
- Como verificar: revisão; script `verificar-glossario` **(alvo)** que lê as palavras _Evite_ do glossário e procura nos identificadores dos arquivos alterados.

**ENG-004 · Design primeiro.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. Nenhuma tela ou componente é codificado sem prancheta **aprovada pelo dono no Paper** (D-744). O fluxo completo está na [seção 13](#13-fluxo-design--código).
- Por quê: retrabalho de tela é o mais caro; o dono aprova pelo que vê.
- Como verificar: o PR de tela cita a prancheta T-xxx aprovada (ENG-161); sem ela, o revisor devolve.

**ENG-005 · Decisão rastreável.** Todo comportamento de negócio aponta para a decisão que o originou (D-xxx, ADR ou T-xxx) **no nome do teste** (`describe('D-083 · instrução de cocho', …)`), **na mensagem do commit** e **na descrição do PR**; nunca em comentário no código (ENG-199). Tela e componente apontam para o Paper pelos metadados de ENG-161 e ENG-166. Comportamento sem decisão vira pergunta ao dono antes de virar código.
- Por quê: o produto tem quase mil decisões; sem rastreio, ninguém sabe se uma regra é bug ou intenção. O nome do teste fica junto do código e quebra se o comportamento mudar; comentário fica velho sem ninguém ver.
- Como verificar: o template de PR pede as decisões cobertas (ENG-134); commitlint (ENG-131); (alvo) `scripts/verificar-rastreio.mjs` falha se um arquivo de teste de `packages/dominio` ou `packages/aplicacao` não tiver ao menos um `describe` que comece com `D-\d{3}`, `ADR \d{4}` ou `T-\d{3}`.

**ENG-006 · Paridade obrigatória.** Nada do que está ativo no app atual some na Central (D-844). Toda tela ou fluxo novo confere a tabela de paridade (seção 11 do inventário).
- Por quê: lançamento único (D-500) sem piloto; o que sumir só aparece no dia D.
- Como verificar: checklist de revisão; o PR de tela marca qual linha da tabela de paridade ele cobre.

---

## 2. Arquitetura: camadas, portas e pastas

### 2.1 Árvore proposta

```text
/
├── apps/
│   └── central/                    # PWA da Central (React + Vite), D-703
│       ├── src/
│       │   ├── app/                # bootstrap, rotas, provedores, cascas S-01 a S-04, flags (D-732)
│       │   │   ├── composicao.ts   # COMPOSIÇÃO de produção do celular: liga adaptadores reais às portas (ENG-214, ADR 0010)
│       │   │   ├── composicaoDeExemplo.ts # COMPOSIÇÃO de exemplo do celular: só para testes e Storybook
│       │   │   └── ProvedorDeCasosDeUso.tsx  # entrega os casos de uso às telas (useCasosDeUso)
│       │   ├── funcionalidades/    # UMA pasta por funcionalidade (ENG-013)
│       │   │   └── <funcionalidade>/
│       │   │       ├── telas/          # contêineres de rota (um arquivo por T-xxx, exporta `prancheta`)
│       │   │       ├── componentes/    # apresentação específica desta funcionalidade
│       │   │       ├── dados/          # hooks: chamam casos de uso ou leem por plataforma/leitura (caminho direto)
│       │   │       ├── formularios/    # esquemas de formulário (derivados de @central/contratos)
│       │   │       ├── index.ts        # API pública da funcionalidade
│       │   │       └── README.md
│       │   ├── plataforma/         # ADAPTADORES de saída: banco-local/, fila/ (ADR 0008), leitura/, supabase/, sentry/, voz/, relogio.ts, ids.ts
│       │   ├── index.css           # tokens do design system (vindos do Paper) — arquivo único de tema
│       │   └── main.tsx
│       └── tests/                  # e2e e testes offline da Central (Playwright)
├── packages/
│   ├── dominio/                    # @central/dominio — DOMÍNIO puro, sem dependências (ADR 0006, ADR 0010)
│   │   └── src/
│   │       ├── compartilhado/      # Resultado, marca, ids, datas do dia da fazenda (D-730), unidades
│   │       ├── autorizacao/        # função única de autorização (D-714)
│   │       ├── rebanho/            # Lote (agregado), composição, eventos do rebanho, foto atual
│   │       ├── estrutura/  nutricao/  estoque/  pastagem/  sanitario/  planejamento/
│   │       ├── documento-versionado/  acompanhamento/
│   │       ├── testes/             # fábricas de teste (criarLoteDeTeste, diaDeTeste...)
│   │       └── index.ts
│   ├── aplicacao/                  # @central/aplicacao — APLICAÇÃO: casos de uso e portas; só importa o domínio
│   │   └── src/
│   │       ├── compartilhado/portas.ts  # Relogio, GeradorDeId, RepositorioDeEventos, FilaDeEnvio, Notificador
│   │       ├── <contexto>/              # os mesmos contextos do domínio
│   │       │   ├── casos-de-uso/        # um arquivo por ação de negócio (lancarDistribuicao.ts + teste)
│   │       │   └── portas.ts            # portas só deste contexto (LeitorDeCochos)
│   │       ├── testes/                  # versões em memória de todas as portas
│   │       └── index.ts
│   ├── contratos/                  # @central/contratos — esquemas Zod das bordas + tipos gerados do banco
│   │   └── src/
│   │       ├── banco.gerado.ts     # gerado por `supabase gen types` (não editar)
│   │       ├── comandos/           # entrada das Edge Functions
│   │       ├── eventos/            # payload de cada tipo de evento, por payload_versao
│   │       └── api-v1/             # API pública versionada (D-742)
│   └── ui/                         # @central/ui — design system (componentes do Paper, sem regra de negócio)
│       └── src/
│           ├── componentes/        # botão, campo, tabela, cartão de indicador... (inventário §7, grupo Base/Dados)
│           └── catalogo/           # histórias do Storybook de cada componente com todos os estados
├── supabase/
│   ├── functions/                  # Edge Functions (Deno), D-718
│   │   ├── _compartilhado/         # autenticação, resposta padrão, log estruturado
│   │   │   ├── composicao.ts       # COMPOSIÇÃO do servidor: liga adaptadores às portas (ENG-214)
│   │   │   └── adaptadores/        # ADAPTADORES de saída: Postgres, Sentry, serviços externos (D-720), relógio, ids
│   │   └── <comando>/index.ts      # adaptador de ENTRADA, um por grupo de comandos (ex.: registrar-eventos)
│   ├── migrations/                 # SQL versionado (legado + schema central)
│   ├── seed/                       # dados de teste sintéticos (ENG-081)
│   └── tests/                      # testes SQL de RLS, triggers e integridade (já existe)
├── src/                            # LEGADO: app atual, em produção até o dia D (ADR 0005)
├── docs/                           # ADRs, produto, specs, engenharia
└── scripts/                        # verificações do CI (bundle, env, glossário, comentários, rastreio...)
```

A Central fica num app novo e separado (`apps/central`), por decisão do dono ([seção 18](#18-pontos-para-o-dono), ponto 6), e o legado continua em `src/` até ser desligado no dia D. As palavras em MAIÚSCULAS na árvore são as quatro camadas da [ADR 0010](../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md): DOMÍNIO, APLICAÇÃO, ADAPTADORES e COMPOSIÇÃO.

### 2.2 Regras

**ENG-010 · Pacotes e responsabilidades.** Cada coisa mora no pacote certo:

| Pacote | Mora aqui | Não mora aqui |
|---|---|---|
| `@central/dominio` | entidades, value objects, eventos e sua aplicação na foto atual, cálculos, validações de regra, autorização, datas do dia da fazenda | React, Supabase, Zod, rede, IndexedDB, Deno, `Date.now()`, textos de tela, portas |
| `@central/aplicacao` | casos de uso (um por ação de negócio) e as portas que eles precisam; versões em memória das portas para teste (ADR 0010) | regra ou cálculo (é do domínio), Zod, React, Supabase, Dexie, Deno, `Date.now()` |
| `@central/contratos` | esquemas Zod de tudo que **entra** pelas bordas (comandos, payloads de evento por versão, API `/v1`), tipos gerados do banco | regra de negócio (só formato) |
| `@central/ui` | componentes visuais genéricos aprovados no Paper e o catálogo deles | dados, chamadas de rede, regra de negócio, termos de uma funcionalidade |
| `apps/central` | telas, composição (`app/composicao.ts`), estado de tela, adaptadores de plataforma | cálculo ou regra de negócio |
| `supabase/functions` | autenticar, validar a entrada (contratos), chamar o caso de uso (ou, no caminho direto, autorizar e gravar), auditar, logar; composição do servidor em `_compartilhado/composicao.ts` | regra de negócio própria (sempre do domínio) |

- Por quê: ADR 0006 exige o núcleo puro e compartilhado; D-705 exige que o servidor revalide com o mesmo núcleo; ADR 0010 separa a orquestração (aplicação) da regra (domínio).
- Como verificar: lint de importação (ENG-012) e revisão.

**ENG-011 · Domínio não importa nada de plataforma.** `packages/dominio` não tem dependências de produção (`"dependencies": {}` no `package.json`) e não importa `react`, `@supabase/*`, `dexie`, `zod`, `node:*`, `Deno`, `window`, `document`, `localStorage`, `fetch` nem `indexedDB`.
- Por quê: o núcleo roda no celular offline, no Deno e nos testes (ADR 0006); qualquer dependência de plataforma quebra uma dessas portas.
- Como verificar: `no-restricted-imports` + `no-restricted-globals` no `eslint.config.js` com escopo `packages/dominio/**`; regra `dominio-sem-dependencias` do `dependency-cruiser` (job `verificacoes-rapidas` (passo `pnpm arquitetura`)); `deno check` do domínio no job `edge-functions`.

**ENG-012 · Direção das dependências.** As setas só vão para baixo:

```text
apps/central ──► @central/ui
     │  ├──────► @central/contratos ──► @central/dominio
     │  └──────► @central/aplicacao ──► @central/dominio
     └─────────────────────────────────► @central/dominio
supabase/functions ──► @central/aplicacao, @central/contratos, @central/dominio
```

Proibido: `dominio` importar qualquer pacote; `aplicacao` importar outro pacote que não o `dominio`; `ui` importar `dominio`, `contratos` ou Supabase; qualquer pacote importar `apps/*` ou `supabase/functions/*`; código da Central importar o legado `src/` (e vice-versa); funcionalidade importar arquivo interno de outra funcionalidade (só pelo `index.ts` dela).
- Por quê: camadas limpas deixam trocar a plataforma (ex.: motor offline da ADR 0008) sem tocar no núcleo; impedem a Central de herdar o legado (ADR 0005).
- Como verificar: `dependency-cruiser` com estas regras e as de ENG-210, bloqueante no job `verificacoes-rapidas` (passo `pnpm arquitetura`) (escolha registrada na ADR 0010, seção 9).

**ENG-013 · Organização por funcionalidade.** Dentro do app, o código é agrupado por **funcionalidade de negócio** (ex.: `nutricao-pan`, `campo-distribuicao`, `carteira`), não por tipo técnico (`hooks/`, `services/` globais). Pastas globais só para o que é de fato transversal (`app/`, `plataforma/`).
- Por quê: uma mudança de negócio mexe numa pasta só; o PR fica focado e fácil de revisar.
- Como verificar: revisão; pasta nova em `apps/central/src/` fora de `app/`, `funcionalidades/` e `plataforma/` é recusada.

**ENG-014 · API pública explícita.** Cada pacote e cada funcionalidade expõe o que é público em `index.ts`. Quem está fora importa só de `@central/dominio`, `@central/ui` ou de `funcionalidades/<nome>`; nunca de um caminho interno.
- Por quê: dá para reorganizar por dentro sem quebrar quem usa.
- Como verificar: `no-restricted-imports` com padrão `@central/*/src/**` (já no lint); (alvo) o mesmo para `funcionalidades/*/!(index)`.

**ENG-015 · Plataforma atrás de adaptador.** Supabase, banco local, rastreio de erros, voz, câmera, mapas e todo serviço externo (D-720) ficam em `plataforma/` (app) ou `_compartilhado/adaptadores/` (functions), atrás de uma **porta** pequena definida pela aplicação (ENG-212). Telas e componentes não importam `@supabase/supabase-js` nem `dexie`.
- Por quê: o motor offline ainda vai ser escolhido (ADR 0008); serviços externos precisam ser trocáveis (D-720). No legado, 34 arquivos importam o Supabase direto (ADR 0006), e isso não se repete.
- Como verificar: `no-restricted-imports` de `@supabase/*` e `dexie` fora de `apps/central/src/plataforma/**` e de `supabase/functions/_compartilhado/adaptadores/**`.

**ENG-016 · Escrita só por Edge Function.** O app **lê** pelo Supabase (com RLS) ou pelo banco local, e **escreve** só chamando uma Edge Function (D-705, D-825). Nada de `insert`, `update`, `upsert`, `delete` ou `rpc` de escrita a partir do app.
- Por quê: o servidor revalida tudo com o núcleo e audita (D-216).
- Como verificar: RLS nega escrita direta e há teste disso (ENG-072); (alvo) lint proíbe `.insert(`, `.update(`, `.upsert(`, `.delete(` em `apps/central/**`.

**ENG-017 · Feature flag por bloco.** Código novo entra na `main` desligado, atrás da flag do seu bloco (D-732). Flags são lidas num lugar só (`app/flags.ts`) e removidas depois do dia D.
- Por quê: não há branch longa; o app atual segue em produção.
- Como verificar: revisão; tela nova sem flag é devolvida.

**ENG-018 · Como criar um módulo novo.** Uma funcionalidade nova segue este roteiro, nesta ordem:
1. Confirmar as decisões D-xxx e as pranchetas T-xxx aprovadas no Paper (ENG-004).
2. Termos novos no `GLOSSARY.md` (ENG-196).
3. Decidir o caminho pelo critério de ENG-217: **camadas completas** ou **caminho direto**, e escrever a escolha no PR.
4. Domínio: tipos, objetos de valor, eventos e regras em `packages/dominio/src/<contexto>/`, **com testes primeiro** (ENG-101).
5. Aplicação (camadas completas): caso de uso em `packages/aplicacao/src/<contexto>/casos-de-uso/`, portas em `portas.ts` e versões em memória em `testes/`, com o teste do caso de uso, copiando o molde da ADR 0010.
6. Contratos: esquemas Zod dos comandos e payloads em `packages/contratos`.
7. Banco: migration do schema `central` com RLS e testes de RLS (seção 6).
8. Adaptadores e composição: adaptadores em `plataforma/` e `_compartilhado/adaptadores/`, com a suíte de contrato da porta (ENG-223); ligação em `app/composicao.ts` e `_compartilhado/composicao.ts` (ENG-214).
9. Edge Function do comando, usando contratos + caso de uso (ou domínio, no caminho direto) (ENG-016).
10. App: `funcionalidades/<nome>/` com `README.md`, `index.ts`, `dados/`, `componentes/`, `telas/`.
11. Storybook (ENG-058), e2e (seção 8) e comparação lado a lado com o Paper (ENG-165).
- Cada passo é uma coisa só e pode ser um PR separado (ENG-132).
- Como verificar: checklist de revisão + Definição de Pronto (seção 11).

**ENG-019 · Um nome de pasta, um idioma.** Pastas e arquivos novos em português, `kebab-case` para pastas (ver nomes de arquivos em ENG-042).
- Por quê: consistência com o glossário e o modelo de dados (D-824).
- Como verificar: revisão.

### 2.3 Camadas, portas e adaptadores (ADR 0010)

A arquitetura completa, com diagrama, o exemplo que serve de molde ("Lançar distribuição no cocho") e a escolha das ferramentas, está na [ADR 0010](../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md). As regras abaixo são o que o revisor confere.

**ENG-210 · Quatro camadas, dependência só para dentro.** O código da Central tem quatro camadas: **domínio** (`@central/dominio`), **aplicação** (`@central/aplicacao`), **adaptadores** (`apps/central/src/plataforma/`, `funcionalidades/*/`, `supabase/functions/`) e **composição** (`app/composicao.ts` de produção, `app/composicaoDeExemplo.ts` só para testes e Storybook, e `_compartilhado/composicao.ts`). A composição importa adaptadores e aplicação; adaptadores importam aplicação e domínio; a aplicação importa só o domínio; o domínio não importa nada. Nenhuma seta volta.
- Por quê: a regra fica protegida de mudanças de plataforma, e o mesmo caso de uso roda no celular, no servidor e no teste (ADR 0006, ADR 0010).
- Como verificar: `dependency-cruiser` com as regras da ADR 0010, seção 9, no job `verificacoes-rapidas` (passo `pnpm arquitetura`) do CI, bloqueante; `package.json` da `aplicacao` só declara `@central/dominio`.

**ENG-211 · Um caso de uso por ação de negócio.** Cada ação que o usuário faz e que tem regra vira um caso de uso com o nome da ação no glossário (`lancarDistribuicao`, `transferirLote`, `publicarPan`), num arquivo próprio em `packages/aplicacao/src/<contexto>/casos-de-uso/`, criado por uma fábrica (`criarLancarDistribuicao(dependencias)`). O caso de uso **orquestra e não calcula**: autoriza (`autorizar`), lê pelas portas, chama o domínio, grava pelas portas e devolve `Resultado`. Nomes genéricos (`salvar`, `processar`, `executar`, `gerenciar`) são recusados.
- Por quê: o fluxo de cada ação fica num lugar só, com o nome que o dono reconhece; a regra fica no domínio, onde é testada sem I/O.
- Como verificar: revisão com a pergunta "se eu apagar este caso de uso, alguma regra de negócio some?" (a resposta tem de ser não); todo caso de uso tem o seu `.test.ts` ao lado, com adaptadores em memória; cobertura do domínio ≥ 90% (ENG-100).

**ENG-212 · Portas pequenas, definidas pela aplicação.** Porta é um `type` em `packages/aplicacao/src/compartilhado/portas.ts` ou `packages/aplicacao/src/<contexto>/portas.ts`, com nome do glossário em português (`RepositorioDeEventos`, `LeitorDeCochos`, `FilaDeEnvio`, `Notificador`), **até 5 operações**, e que recebe e devolve **tipos do domínio** (nunca linha do banco, tipo do Supabase ou do Dexie, `Response`).
- Por quê: porta pequena é fácil de implementar em memória e de trocar; tipo de plataforma na porta amarra a aplicação ao fornecedor.
- Como verificar: revisão conta as operações; `no-restricted-imports` em `packages/aplicacao/**` proíbe `@supabase/*`, `dexie`, `zod`, `react` e outro pacote além de `@central/dominio`; `aplicacao-so-conhece-dominio` do `dependency-cruiser` barra `apps/` e `supabase/`.

**ENG-213 · Adaptador implementa uma porta e só traduz.** Adaptador de saída mora em `apps/central/src/plataforma/` ou `supabase/functions/_compartilhado/adaptadores/`, implementa uma porta (`satisfies NomeDaPorta`), valida com `@central/contratos` todo dado que vem de fora antes de devolver tipo do domínio (ENG-025) e não tem regra de negócio. Adaptador de entrada (hook de `dados/`, Edge Function, API, MCP, IA) valida a entrada, monta o comando e chama o caso de uso.
- Por quê: regra em adaptador não roda nos outros ambientes e não é testada pelo domínio.
- Como verificar: revisão procura `if` de negócio em `plataforma/` e `_compartilhado/adaptadores/`; suíte de contrato da porta (ENG-223).

**ENG-214 · Uma composição de produção por ambiente.** Os adaptadores são criados e ligados às fábricas dos casos de uso em **um lugar só por ambiente**: `apps/central/src/app/composicao.ts` (celular), `supabase/functions/_compartilhado/composicao.ts` (servidor) e a função `montarCenario` de cada teste. No celular existe também a composição de exemplo, `apps/central/src/app/composicaoDeExemplo.ts`: ela vale só para testes e Storybook, pode importar `@central/aplicacao/testes` e os exemplos, e a de produção não importa exemplo nenhum. As telas recebem os casos de uso por `useCasosDeUso()` (de `app/ProvedorDeCasosDeUso.tsx`); nenhuma tela, componente ou Edge Function cria adaptador.
- Por quê: um lugar só para ver "o que está ligado a quê" em cada ambiente; trocar um adaptador é mudar uma linha; e a produção nunca mostra dado de exemplo (D-963, D-982).
- Como verificar: `dependency-cruiser`: dentro de `app/`, só `composicao.ts` e `composicaoDeExemplo.ts` importam `plataforma/`; a entrada do bundle (`main.tsx`) não alcança `composicaoDeExemplo.ts`, `plataforma/memoria/exemplos/`, `plataforma/exemplo/`, os módulos de exemplo nem `@central/aplicacao/testes`; telas, componentes e formulários não importam `plataforma/`; Edge Function de comando não importa `_compartilhado/adaptadores/` (ADR 0010, seção 9).

**ENG-215 · Sem framework de injeção de dependência.** Injeção é manual: a fábrica recebe um objeto `dependencias` e devolve a função do caso de uso. Proibido container de DI, decorators, `reflect-metadata`, classe de serviço singleton e localizador de serviço global.
- Por quê: o ligamento fica explícito e revisável; decorators ficam fora de `erasableSyntaxOnly` (ENG-041) e complicam o Deno.
- Como verificar: (alvo) `no-restricted-imports` de `inversify`, `tsyringe`, `typedi`, `awilix` e `reflect-metadata`; `tsc` sem `experimentalDecorators` nos `tsconfig` novos; ENG-205 para qualquer biblioteca estrutural.

**ENG-216 · Relógio e id sempre por porta.** Em `packages/aplicacao`, a hora atual vem só da porta `Relogio` e ids novos só da porta `GeradorDeId`; o caso de uso passa os **valores** (`agora`, `id`) ao domínio. `Date.now()`, `new Date()` sem argumento, `crypto.randomUUID` e bibliotecas de uuid só existem nos adaptadores `plataforma/relogio.ts`, `plataforma/ids.ts` e `_compartilhado/adaptadores/{relogio,ids}.ts`.
- Por quê: teste determinístico (ENG-109) e cálculo reproduzível (D-722); o dia da fazenda depende da hora, e a hora errada muda o dia (D-730).
- Como verificar: `no-restricted-syntax`/`no-restricted-properties` em `packages/**`, `apps/central/**` e `supabase/functions/**` para `Date.now`, `new Date()` sem argumento, `Math.random` e `crypto.randomUUID`, desligadas só nos adaptadores `relogio.ts` e `ids.ts`.

**ENG-217 · Camadas completas ou caminho direto, por critério objetivo.** Use **camadas completas** (caso de uso + portas + adaptadores) quando a funcionalidade tiver ao menos um: (a) **regra de negócio** (validação além do formato, cálculo, invariante); (b) **escrita offline**; (c) **mais de um adaptador possível** (mais de um canal, como tela e API/MCP/IA, ou serviço externo trocável, D-720). Senão, use o **caminho direto**: leitura pela consulta tipada de `plataforma/leitura/` chamada do hook de `dados/`; cadastro simples online pela Edge Function do comando, que valida (contratos), autoriza, grava e audita, sem caso de uso nem porta. Caminho direto que ganha (a), (b) ou (c) é promovido no mesmo PR.
- Por quê: camada que só repassa dados é burocracia (ENG-001); regra fora das camadas não roda offline nem nos outros canais.
- Como verificar: a descrição do PR tem a linha `Caminho: camadas completas (a/b/c)` ou `Caminho: direto`; o revisor confere o critério.

**ENG-218 · Interface só com motivo.** Proibido criar `type`/`interface` de porta, classe abstrata ou "estratégia" com uma só implementação, **sem** um dos motivos de ENG-217. Portas de plataforma (banco, fila, rede, relógio, id, serviço externo) sempre têm a versão de teste em `packages/aplicacao/src/testes/` e, por isso, nunca têm uma só implementação.
- Por quê: abstração sem segundo uso é custo sem ganho (ENG-001).
- Como verificar: revisão pergunta "quais são as implementações desta porta?"; porta sem versão em memória em `testes/` é devolvida; (alvo) `knip` acusa tipos exportados sem uso.

**ENG-219 · Agregado protege as próprias invariantes.** Agregado (Lote com a sua Composição, Documento versionado, Saldo de estoque) só muda pelas funções do seu módulo no domínio (`aplicarEvento` e afins), que devolvem um objeto novo ou um erro tipado. Invariantes ficam nessas funções, com teste: cabeças de uma linha **nunca negativas**; lote sem cabeças gera `lote_encerrado` (D-828); lote encerrado não recebe evento novo, só correção ou anulação (D-709); versão publicada de documento não muda (D-724). Ninguém monta ou altera um agregado com spread fora do módulo dele.
- Por quê: invariante verificada em um lugar só não pode ser esquecida por um caso de uso ou uma tela.
- Como verificar: tipos `Readonly` e construtoras (ENG-021, ENG-040); teste de propriedade das invariantes (ex.: nenhuma sequência de eventos válidos deixa cabeças negativas); revisão.

**ENG-220 · Contextos delimitados alinhados ao glossário.** `dominio/src/` e `aplicacao/src/` têm as mesmas pastas de contexto, que seguem as seções do `GLOSSARY.md` (`estrutura`, `rebanho`, `nutricao`, `estoque`, `pastagem`, `sanitario`, `planejamento`, `documento-versionado`, `acompanhamento`, mais `autorizacao` e `compartilhado`). Um contexto usa outro só pelo `index.ts` dele, e não há ciclo entre contextos.
- Por quê: linguagem ubíqua (ENG-003) também na estrutura; ciclo entre contextos é sinal de fronteira errada.
- Como verificar: (alvo) `dependency-cruiser` com `circular` e regra de importação só pelo `index.ts`; pasta de contexto nova exige o termo no glossário (ENG-196).

### 2.4 SOLID como pergunta de revisão

Cada letra é uma **pergunta** que o revisor faz ao PR, com a verificação ao lado. Exemplos do domínio na [ADR 0010](../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md), seção 5.

**ENG-221 · S · Um motivo para mudar.** Pergunta: "quem pediria mudança neste arquivo?". Se a resposta tiver mais de um assunto (ex.: a fórmula da instrução de cocho e o fluxo de sincronização), o arquivo é dividido. Um caso de uso por ação (ENG-211), uma regra por módulo do domínio.
- Por quê: arquivo com dois motivos muda o tempo todo e quebra o que não devia.
- Como verificar: revisão; `max-lines` de 250 por arquivo e os limites de ENG-227 acusam o arquivo que cresceu demais.

**ENG-222 · O · Variação nova por acréscimo.** Pergunta: "para aceitar o caso novo, eu precisei mexer em `if` espalhados?". Variação nova entra como membro novo de uma união discriminada (tipo de evento, situação, erro) com o seu tratamento, e o `switch` exaustivo obriga a tratar o novo membro em todo lugar.
- Por quê: o compilador aponta todos os lugares a revisar; nada é esquecido.
- Como verificar: `tsc` + `@typescript-eslint/switch-exhaustiveness-check` (ENG-039).

**ENG-223 · L · Toda implementação de uma porta se comporta igual.** **No modo entrega (D-1025), a suíte de contrato é recomendação, não obrigação.** Pergunta: "se eu trocar o adaptador real pelo em memória, o caso de uso percebe?". Cada porta tem uma **suíte de contrato** (função `verificarContratoDe<Porta>(criar)`) que roda contra a versão em memória e contra cada adaptador real (banco local com `fake-indexeddb`, Postgres na réplica do CI). A versão em memória é **tão estrita quanto o banco**: não devolve o que o banco não devolve (ex.: vínculos de um usuário inativo), não aceita o que o banco recusa e conhece todos os estados que o banco conhece (ex.: alerta `tratado`). Adaptador de saída **novo** do app (`apps/central/src/plataforma/`) só entra com a suíte de contrato da sua porta; se a porta ainda não tem suíte, o PR que cria o adaptador cria a suíte. Para adaptador **alterado** e para todo adaptador das Edge Functions (Deno), a exigência é **(alvo)** até existir job do CI com banco para as functions; até lá, a suíte que faltar vira nota do revisor com ticket filho (ENG-145).
- Por quê: o teste do caso de uso com o adaptador em memória só vale se o adaptador real fizer o mesmo (ex.: idempotência, ENG-090). Na auditoria por amostra de 09/12/2026, o dublê divergia do banco em 9 de 10 tickets, e um defeito em produção passou assim: o lançamento de autor desativado é recusado pelo servidor, e o dublê dizia que ia para a revisão (D-986, D-987). Até então só duas portas tinham suíte, e só contra a versão em memória.
- Como verificar: o adaptador de saída tem o teste que chama a suíte de contrato da sua porta; quando o adaptador fala com o Postgres, o teste roda no banco local do CI (jobs `banco`, `central-acesso` ou `central-campo`); a revisão recusa adaptador novo do app sem esse teste e, para adaptador alterado ou das functions, registra a falta como nota com ticket filho (ENG-234); (alvo) job do CI com banco para os testes das Edge Functions; (alvo) `scripts/verificar-contratos.mjs` falha se um adaptador de `plataforma/` ou de `_compartilhado/adaptadores/` não tiver teste que chame `verificarContratoDe`.

**ENG-224 · I · Porta do tamanho do uso.** Pergunta: "o caso de uso usa todas as operações das portas que recebe?". Porta tem até 5 operações (ENG-212); caso de uso que usa uma parte recebe uma porta menor, não um "repositório da fazenda" inteiro.
- Por quê: porta grande obriga o teste a simular o que não usa e acopla casos de uso que não têm nada em comum.
- Como verificar: revisão; o tipo `Dependencias<CasoDeUso>` lista só as portas usadas, e (alvo) `knip` acusa operação de porta que nenhum caso de uso chama.

**ENG-225 · D · A aplicação depende de portas, nunca de adaptadores.** Pergunta: "este caso de uso importa alguma coisa de `apps/`, `supabase/` ou de uma biblioteca de plataforma?". A resposta tem de ser não; quem conhece o adaptador é só a composição.
- Por quê: é o que deixa o mesmo caso de uso rodar no celular, no servidor e no teste.
- Como verificar: `dependency-cruiser` (`aplicacao-so-conhece-dominio`, job `verificacoes-rapidas` (passo `pnpm arquitetura`)) e ENG-212.

---

## 3. Domínio

**ENG-020 · Entidades com identidade.** Entidade (lote, pasto, cocho, documento...) tem `id` uuid v7 gerado no cliente (modelo §1, D-824) e é comparada pelo `id`. Gerar ids só pela porta `GeradorDeId` (ENG-216); o gerador uuid v7 de verdade fica em `plataforma/ids.ts` e `_compartilhado/adaptadores/ids.ts`, e o domínio recebe o id pronto e valida o formato na construtora (`paraIdDeEvento`).
- Por quê: o celular cria registros offline sem colidir, e o id ordenável ajuda a ordenar eventos.
- Como verificar: lint proíbe `crypto.randomUUID` e bibliotecas de uuid fora de `plataforma/ids.ts` e `_compartilhado/adaptadores/ids.ts`; teste do gerador.

**ENG-021 · Value objects para unidades e dinheiro.** Peso (kg), cabeças, área (ha), consumo (g/cab/dia), dinheiro (R$) e dia da fazenda são **tipos marcados** (branded types) criados por uma função construtora que valida e devolve `Resultado` (ENG-024). Somar kg com cabeças não compila.
- Por quê: unidades erradas geram número errado, e número errado atinge a carteira inteira (D-500). O modelo fixa as unidades (modelo §1).
- Como verificar: `tsc`; testes das construtoras (limites, negativo, zero, casas decimais).

**ENG-022 · Eventos como união discriminada.** Cada tipo de evento (modelo §7.3) é um membro de uma união discriminada por `tipo`, com `payloadVersao`. Para cada tipo existem, no domínio: `validar`, `aplicar(foto, evento) → Resultado<foto>` e, quando aplicável, a regra de correção/anulação (D-709). Evento é **imutável**: o domínio nunca altera um evento existente (ADR 0007).
- Por quê: o livro de eventos é a base do histórico, do recálculo e do conflito.
- Como verificar: `switch` exaustivo (ENG-039) obriga a tratar todo tipo novo; teste de propriedade "reconstruir a foto atual do zero dá o mesmo resultado que aplicar em sequência"; tipos `Readonly`.

**ENG-023 · Funções puras.** Regra e cálculo são funções puras: mesma entrada, mesma saída, sem efeito colateral. Hora atual, fuso, id e aleatoriedade chegam **por parâmetro** como valores (ex.: `agora: Instante`, obtido pelo caso de uso na porta `Relogio`; ENG-216), nunca de `Date.now()`, `new Date()` sem argumento ou `Math.random()`.
- Por quê: cálculo reproduzível com as versões usadas (D-722) e teste sem truques de tempo.
- Como verificar: `no-restricted-syntax`/`no-restricted-properties` em `packages/dominio/**` para `Date.now`, `new Date()` sem argumento e `Math.random`.

**ENG-024 · Erro de regra é valor, não exceção.** Função de domínio que pode falhar por **regra de negócio** devolve `Resultado<T, ErroDeDominio>`:

```ts
export type Resultado<T, E> =
  | { readonly ok: true; readonly valor: T }
  | { readonly ok: false; readonly erro: E };
```

Os erros são uniões discriminadas por `codigo` em `snake_case` português (ex.: `{ codigo: 'lote_sem_cabecas', loteId }`). `throw` só para **defeito de programação** (invariante que nunca deveria quebrar), com `ErroInterno`.
- Por quê: o chamador é obrigado a tratar o erro; a tela traduz cada código para uma mensagem com saída (ENG-154).
- Como verificar: `tsc` (o código de erro é tipado); (alvo) lint proíbe `throw` em `packages/dominio/**` fora de `ErroInterno`; revisão.

**ENG-025 · Validação com Zod só nas bordas.** Todo dado que **entra** de fora (corpo de requisição, payload de evento vindo do celular, resposta de serviço externo, JSON do banco local, parâmetro de URL, arquivo importado) é validado com o esquema Zod de `@central/contratos` **antes** de chegar ao domínio. Dentro do domínio, os tipos já são confiáveis.
- Por quê: o servidor não confia no celular (D-705); o domínio fica livre de dependência (ENG-011).
- Como verificar: teste de contrato de cada Edge Function (ENG-103); revisão procura `as` sobre dado externo (ENG-037).

**ENG-026 · Datas só pela biblioteca do domínio.** Toda data de negócio é um **dia da fazenda** (`DiaDaFazenda`, sem hora, no fuso da fazenda; D-730). Conversões entre instante UTC e dia da fazenda passam só por `packages/dominio/src/compartilhado/datas.ts`. Proibido no código novo: `toISOString().slice(0, 10)`, `new Date('AAAA-MM-DD')`, `getTimezoneOffset`, `date-fns` direto fora do módulo de datas.
- Por quê: elimina o bug do dia que vira depois das 21h (D-730).
- Como verificar: (alvo) lint `no-restricted-syntax`/`no-restricted-imports` fora do módulo de datas; testes do módulo com fusos diferentes e virada de dia.

**ENG-027 · Versão da regra em todo resultado.** Cada cálculo exporta a sua `VERSAO_REGRA`. Todo resultado guardado e todo evento aplicado registra as versões usadas (padrões, fórmulas, regra; D-722, `regra_versao` no modelo §7.1). Mudar a saída de um cálculo **exige** subir a versão.
- Por quê: refazer o mesmo cálculo depois e recalcular tudo quando a regra muda (D-723).
- Como verificar: teste de caracterização por cálculo (casos fixos com a saída esperada, guardados por versão). Se a saída mudar e a versão não, o teste falha.

**ENG-028 · Autorização única.** "Este usuário pode fazer esta ação nesta fazenda?" é respondido só por `autorizar(usuario, acao, fazenda)` do domínio (D-714). Tela, Edge Function, API, MCP, IA e offline chamam essa função; nenhum `if (papel === 'consultor')` espalhado.
- Por quê: uma regra só para todos os canais (ADR 0009).
- Como verificar: (alvo) lint procura comparações com nomes de papel fora de `dominio/autorizacao`; testes da matriz perfil a perfil (ENG-104).

**ENG-029 · Documento versionado é um só.** PAN, Plano tático, sanitário, alimentar, tratos, metas, fechamentos, relatório de visita e retrospectiva usam o **mecanismo genérico** de documento versionado (D-724) e só definem conteúdo e validações.
- Por quê: estados, trava, aprovação, entrega e PDF iguais em todo produto.
- Como verificar: revisão; nenhum tipo de documento declara os próprios estados ou a própria trava.

**ENG-030 · Nomes do domínio em português.** Tipos, funções e campos de negócio em português, seguindo o glossário: `calcularConsumoPorCabeca`, `Lote`, `diaFato`, `EntradaPlanejada`. Inglês só para termos técnicos sem tradução útil (`id`, `hook`, `payload`, `map`).
- Por quê: ENG-003; o modelo de dados já é em português (D-824).
- Como verificar: revisão + `verificar-glossario` (alvo).

**ENG-031 · Dado calculado não é digitado, número sem base aparece como tal.** O domínio nunca devolve um número inventado: quando falta base, devolve um valor marcado (`{ tipo: 'sem_pesagem' }`, `{ tipo: 'estimado', valor }`) que a tela mostra como tal (D-041, D-043).
- Por quê: o "Peso médio: 8 kg" do Painel antigo não pode se repetir.
- Como verificar: tipo de retorno obriga a tratar o caso; teste do caso "sem dado" em todo cálculo.

---

## 4. TypeScript e código limpo

**ENG-035 · Estrito total.** O `tsconfig` base dos pacotes novos liga, além de `strict`: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `useUnknownInCatchVariables`, `verbatimModuleSyntax`.
- Por quê: D-734 exige TypeScript estrito; os erros de índice e opcional são os mais comuns em cálculo.
- Como verificar: `pnpm exec tsc -b` bloqueante no CI (já existe); (alvo) `tsconfig.base.json` dos pacotes com essas opções.

**ENG-036 · Sem `any`.** Proibido `any` explícito ou implícito. Para dado desconhecido use `unknown` e valide (ENG-025).
- Por quê: D-734.
- Como verificar: `@typescript-eslint/no-explicit-any: error` e `@typescript-eslint/no-unsafe-*` (preset `strict-type-checked`) nos caminhos novos, bloqueante.

**ENG-037 · Sem asserção de tipo solta.** Asserção de tipo (`as`, `!`, `<T>`) só dentro de **funções de conversão nomeadas e testadas**, em arquivos listados no `eslint.config.js`. Hoje a lista tem um arquivo: `packages/dominio/src/compartilhado/marca.ts`, cuja função `marcar` é chamada pelas construtoras do domínio (`paraDiaDaFazenda`, `criarSacos`…) **depois** de validar o valor, e que não sai no `index.ts` do pacote. Fora dessa lista, use validação (Zod nas bordas, ENG-025), estreitamento de tipo ou `satisfies`. `as const` e `satisfies` são livres. Não há comentário de justificativa: o nome da função de conversão diz o que ela garante, e o PR que acrescenta um arquivo à lista explica o motivo.
- Por quê: `as` mente para o compilador; a maior parte dos bugs de dado externo nasce aí.
- Como verificar: `@typescript-eslint/consistent-type-assertions` (`assertionStyle: 'never'`) e `@typescript-eslint/no-non-null-assertion` nos caminhos novos, desligadas só por um bloco `files` no `eslint.config.js` para os arquivos da lista (mudança de configuração aprovada pelo dono, ENG-124); `eslint-disable` não existe (ENG-123, ENG-199); teste de cada construtora que usa `marcar`.

**ENG-038 · Tipos do banco são gerados.** Os tipos das tabelas do schema `central` vêm de `supabase gen types` para `packages/contratos/src/banco.gerado.ts`. Ninguém escreve à mão o formato de uma linha do banco (D-731).
- Por quê: tipo escrito à mão diverge da migration.
- Como verificar: ENG-076 (CI regenera e compara).

**ENG-039 · `switch` exaustivo.** Todo `switch` (ou mapa) sobre união discriminada trata todos os casos e termina com `default: return naoDeveriaAcontecer(x)` (`x: never`).
- Por quê: tipo de evento, situação ou erro novo obriga a revisar todos os lugares.
- Como verificar: `@typescript-eslint/switch-exhaustiveness-check: error`; `tsc`.

**ENG-040 · Imutabilidade por padrão.** Tipos de domínio e props usam `readonly` e `ReadonlyArray`; funções devolvem objetos novos em vez de alterar a entrada. `let` só quando o valor muda de fato.
- Por quê: eventos e fotos atuais são imutáveis (ADR 0007); mutação escondida quebra o recálculo.
- Como verificar: `prefer-const`; (alvo) `@typescript-eslint/prefer-readonly` e `prefer-readonly-parameter-types` no domínio; revisão.

**ENG-041 · Sem `enum` e sem `namespace`.** Use união de literais (`'aceito' | 'em_revisao'`) e objetos `as const`.
- Por quê: `erasableSyntaxOnly` já está ligado no `tsconfig.app.json`, e o Deno/Vite tratam só a sintaxe que some na compilação.
- Como verificar: `tsc` com `erasableSyntaxOnly`.

**ENG-042 · Convenções de nomes.**

| O quê | Convenção | Exemplo |
|---|---|---|
| Componente React (arquivo e nome) | `PascalCase.tsx` | `CartaoDeIndicador.tsx` |
| Tela (contêiner de rota) | `Tela` + nome, exporta `prancheta` (ENG-161) | `TelaPan.tsx` com `prancheta = 'T-220'` |
| Hook | `use` + verbo/nome, `camelCase.ts` | `useLoteAtual.ts` |
| Módulo não visual | `camelCase.ts` | `consumoPorCabeca.ts` |
| Teste | mesmo nome + `.test.ts(x)`, ao lado do arquivo | `consumoPorCabeca.test.ts` |
| Pasta | `kebab-case` | `documento-versionado/` |
| Tipo / interface | `PascalCase`, substantivo | `EntradaPlanejada` |
| Função | `camelCase`, verbo no infinitivo | `aplicarEvento`, `calcularLotacao` |
| Booleano | `eh`/`tem`/`pode` + nome | `ehRascunho`, `podePublicar` |
| Constante de módulo | `UPPER_SNAKE_CASE` | `VERSAO_REGRA` |
| Código de erro / evento / coluna | `snake_case` | `lote_sem_cabecas`, `contagem_ajustada` |
| Edge Function | `kebab-case`, verbo | `registrar-eventos` |

- Por quê: consistência com o legado (componentes em PascalCase, módulos em camelCase) e com o banco (D-824).
- Como verificar: (alvo) `@typescript-eslint/naming-convention` e `unicorn/filename-case` por padrão de pasta; revisão.

**ENG-043 · Tipos derivados, não repetidos.** Tipos de formulário e de API derivam dos esquemas Zod (`z.infer`) ou dos tipos do domínio (`Pick`, `Omit`); não se redeclara o mesmo formato.
- Por quê: ENG-002.
- Como verificar: revisão.

**ENG-044 · Sem exportação default.** Módulos novos usam exportação nomeada (exceção: arquivos que a ferramenta exige como default, como configs e rotas com `lazy`).
- Por quê: renomear e buscar fica confiável para agentes e pessoas.
- Como verificar: `no-restricted-syntax` recusa `export default` (mensagem ENG-044), com exceções declaradas no bloco das configurações do `eslint.config.js`.

### 4.1 Código limpo

Valem para todo código novo da Central. Os limites numéricos ficam no `eslint.config.js` dos caminhos novos (`packages/`, `apps/central/`, `supabase/functions/`); os arquivos de teste têm limites próprios, mais folgados, declarados no mesmo arquivo.

**ENG-226 · Nomes que dizem o que é.** Função e caso de uso: **verbo** no infinitivo (`calcularLotacao`, `lancarDistribuicao`). Tipo: **substantivo** (`EntradaPlanejada`, `CochoDoLote`). Booleano: `eh`/`tem`/`pode` (ENG-042). Termos do glossário (ENG-003, ENG-030). Proibidos abreviações (`qtd`, `lt`, `cab`) e nomes vazios (`dados`, `info`, `tmp`, `obj`, `item2`, `helper`, `utils`, `manager`, `service`) como identificadores.
- Por quê: sem comentários (ENG-199), o nome é a documentação.
- Como verificar: `id-denylist` com a lista acima (já no lint); (alvo) `@typescript-eslint/naming-convention`; `verificar-glossario` (ENG-003, alvo); revisão.

**ENG-227 · Funções pequenas, com limites medidos.** Limites do lint, por caminho:

| Regra do ESLint | `packages/dominio`, `packages/aplicacao`, `packages/contratos`, `supabase/functions` | `apps/central` e `packages/ui`, todo o código (bloco `TELAS` do `eslint.config.js`) |
|---|---|---|
| `max-lines-per-function` (sem linhas em branco) | 30 | 60 |
| `complexity` | 8 | 10 |
| `max-params` | 3 (mais que isso: um objeto com nome) | 3 |
| `max-depth` | 3 | 3 |
| `max-lines` por arquivo (sem linhas em branco) | 250 | 250 |

- Por quê: função curta tem um nome que diz tudo e é fácil de testar; os números tornam "pequena" verificável.
- Como verificar: as regras acima, bloqueantes, no `eslint.config.js` (nos testes, 200 linhas por função e 500 por arquivo). Subir um limite segue ENG-124.

**ENG-228 · Sem números mágicos.** Número com significado de negócio é constante nomeada no domínio, em `UPPER_SNAKE_CASE`, perto da regra que o usa: `KG_POR_UA = 450` (D-140), `QUILOS_POR_ARROBA_DE_CARCACA = 15`, `GRAMAS_POR_QUILO = 1000`. Valor que vem de Padrão Máxima (tolerâncias, faixas, D-046) não é constante: é dado versionado (D-722).
- Por quê: o número ganha nome e origem; muda num lugar só.
- Como verificar: `@typescript-eslint/no-magic-numbers` em `packages/dominio/**` e `packages/aplicacao/**`, aceitando só `0`, `1` e `-1`, desligada nos testes.

**ENG-229 · Sem flag booleana como parâmetro.** Função não recebe `boolean` para escolher o comportamento (`publicar(documento, true)`). Em vez disso: duas funções com nomes próprios (`publicarPan`, `salvarRascunhoDoPan`) ou uma união de literais com nome (`modo: 'rascunho' | 'publicacao'`).
- Por quê: `true` na chamada não diz nada a quem lê; a flag esconde duas funções numa.
- Como verificar: `no-restricted-syntax` com o seletor `:function > Identifier[typeAnnotation.typeAnnotation.type='TSBooleanKeyword']`, mais o equivalente para propriedade booleana em objeto de opções, nos caminhos novos; revisão.

**ENG-230 · Retorno antecipado.** Trate o caso de erro ou de saída primeiro e retorne; o caminho principal fica sem aninhamento. Sem `else` depois de `return`.
- Por quê: menos níveis, leitura de cima para baixo, como o molde da ADR 0010.
- Como verificar: `no-else-return` e `max-depth` (ENG-227); revisão.

**ENG-231 · Imutabilidade.** Complementa ENG-040: nada de reatribuir parâmetro nem alterar objeto recebido; listas do domínio são `ReadonlyArray`, e "mudar" é devolver um objeto novo. Mutação local só dentro de adaptador ou de versão em memória de porta, nunca no domínio nem no caso de uso.
- Por quê: eventos e fotos atuais são imutáveis (ADR 0007); mutação escondida quebra o recálculo e o teste.
- Como verificar: `prefer-const`; `no-param-reassign` com `props: true`; `tsc` com `readonly` (um `push` em `ReadonlyArray` não compila).

**ENG-232 · Sem código morto.** Nada de exportação, arquivo, dependência, variável ou ramo sem uso; nada de código comentado (ENG-199) nem de `if (false)`.
- Por quê: código morto confunde agentes e pessoas e custa revisão.
- Como verificar: `noUnusedLocals`/`noUnusedParameters` (ENG-035); `no-unreachable` e `no-constant-condition`; (alvo) `knip` bloqueante no CI (ENG-209).

**ENG-233 · Não se repita, com bom senso (regra de três).** Duas cópias parecidas de código técnico podem ficar; na **terceira**, extrai-se uma função com nome do negócio. Regra de negócio, cálculo, permissão e constante **nunca** se repetem, nem uma vez (ENG-002).
- Por quê: abstrair cedo demais cria acoplamento errado (ENG-001); copiar regra cria divergência.
- Como verificar: (alvo) `jscpd` (ENG-002); revisão pergunta "esta é a terceira cópia?".

---

## 5. React e UI

**ENG-050 · Apresentação × contêiner.** Componente de **apresentação** (`@central/ui` e `funcionalidades/*/componentes/`) recebe dados por props e avisa por eventos (`onSalvar`); não busca dado, não chama Supabase nem banco local, não conhece permissão. **Contêiner** (`telas/`) busca dados pelos hooks de `dados/`, chama `autorizar` e decide qual estado mostrar.
- Por quê: o componente de apresentação aparece no Storybook e é testado sem montar o mundo inteiro.
- Como verificar: lint de importação (ENG-012/ENG-015) proíbe `dados/` e `plataforma/` dentro de `componentes/`; todo componente de apresentação tem entrada no catálogo (ENG-058).

**ENG-051 · Três tipos de estado, três lugares.**

| Estado | Onde fica | Exemplo |
|---|---|---|
| Do servidor ou do banco local | hooks de `dados/` sobre a camada de leitura escolhida com o motor offline (ADR 0008) | lotes da fazenda, PAN publicado |
| Da tela | `useState`/`useReducer` no contêiner; filtros, aba e período **na URL** (`searchParams`) | aba aberta, ordenação da tabela |
| Offline e pendências | banco local + fila de sincronização em `plataforma/` | eventos não enviados |
| Global | só sessão, tema, fazenda ativa e flags, por `Context` | usuário logado |

Nenhuma biblioteca de estado global nova sem ADR. A camada de leitura por trás dos hooks de `dados/` (ex.: TanStack Query ou leitura direta do banco local) **começa com o módulo de campo, já sobre a fila própria** (D-894, D-898) (ADR 0008), por decisão do dono; a escolha vira ADR. Até lá, telas e componentes não dependem dela.
- Por quê: estado duplicado entre servidor e tela é a fonte mais comum de tela mostrando dado velho; filtros na URL deixam o link compartilhável.
- Como verificar: revisão; ENG-205 para qualquer biblioteca nova.

**ENG-052 · Formulário com react-hook-form + Zod.** Todo formulário usa `react-hook-form` com `zodResolver` e o esquema de `@central/contratos` (o mesmo que a Edge Function usa). Validação no **blur**, erro abaixo do campo (DESIGN.md §12), resumo de erros no topo quando houver mais de um. Formulário de campo tem botão de voz (D-655).
- Por quê: a validação do celular e a do servidor são a mesma (D-705).
- Como verificar: teste do formulário (envio válido, erro por campo); revisão.

**ENG-053 · Acessibilidade WCAG 2.1 AA.** Contraste AA nos dois temas, alvo de toque ≥ 44 × 44 px, foco visível só por teclado (`:focus-visible`), rótulo visível em todo campo, erro ligado por `aria-describedby`, `<button>` para ação e `<a>` para navegação, ícone sozinho com `aria-label`, `prefers-reduced-motion` respeitado, hierarquia de títulos sem pular níveis (D-745, DESIGN.md §9).
- Por quê: D-745; uso no sol do campo e com luva.
- Como verificar: axe nas histórias do `@central/ui`, nos temas claro e escuro, bloqueante no job `verificacoes-rapidas` (passos do Storybook); `axe-core` nos testes de tela que já o usam; (alvo) `eslint-plugin-jsx-a11y` (preset `strict`) bloqueante e axe nos e2e (`@axe-core/playwright`), **zero violações** sérias/críticas; teclado no checklist de revisão.

**ENG-054 · Só tokens semânticos.** Cores, raios, fontes, sombras e espaçamentos vêm dos tokens do tema (`packages/ui/src/tema.css` na Central; `src/index.css` no app atual) por classes semânticas (`bg-primary`, `text-muted-foreground`, `border-border`, `rounded-none`, `font-display`), como manda o `AGENTS.md`. Proibido: hex, `rgb()`, `bg-[#...]`, cores não semânticas do Tailwind (`text-green-500`), raio arbitrário fora das exceções do `AGENTS.md`.
- Por quê: trocar o design system é editar um arquivo só; o tema escuro funciona sozinho (D-402).
- Como verificar: (alvo) regra de lint (`no-restricted-syntax` em `className` + `eslint-plugin-tailwindcss` ou script `verificar-estilos`) que falha com hex, `[#`, `-(red|green|blue|gray|amber|orange)-\d` e `rounded-[` fora da lista permitida.

**ENG-055 · Sem estilo solto.** Sem `style={{}}`, exceto valor **dinâmico** (largura de barra, posição em gráfico) e sempre com `var(--token)`. Sem CSS por componente, sem CSS-in-JS. Variantes com `class-variance-authority`; classes condicionais com `cn()`.
- Por quê: `AGENTS.md` §2.
- Como verificar: (alvo) lint procura `style={{` com literal de cor ou tamanho; revisão.

**ENG-056 · Componente só entra se existir no Paper.** Componente novo em `@central/ui` ou variante nova de um existente só entra se estiver desenhado e aprovado no Paper (inventário §7). O PR cita a prancheta.
- Por quê: o Paper é a fonte da verdade visual (seção 13); evita a biblioteca crescer com variantes que ninguém desenhou.
- Como verificar: checklist de revisão (ENG-161).

**ENG-057 · Reaproveitar antes de criar.** Antes de criar um componente, procure no catálogo. Os componentes base do shadcn/Radix ficam em `@central/ui` com a aparência do Paper; telas não usam Radix direto.
- Por quê: uma família só de botões, campos e tabelas.
- Como verificar: (alvo) lint proíbe `radix-ui` e `@radix-ui/*` fora de `packages/ui`.

**ENG-058 · Catálogo de componentes com todos os estados.** Todo componente de `@central/ui` (e todo componente de domínio reutilizado, inventário §7) tem página no catálogo com: padrão, hover, foco, desabilitado, carregando, erro, vazio, texto longo, **tema claro e escuro**, **celular e PC**. O catálogo é o **Storybook** (decisão do dono, [seção 18](#18-pontos-para-o-dono)).
- Por quê: é onde o dono e o revisor conferem cada peça sozinha, e onde a acessibilidade automática (axe) testa os componentes.
- Como verificar: (alvo) script do CI falha se um componente exportado de `@central/ui` não tem história no Storybook.

**ENG-059 · Toda tela desenha os cinco estados.** Carregando (skeleton), vazio (com a ação que resolve), offline (o que funciona e o que não), erro (com saída) e sem permissão (inventário §0). Mais o status de sincronização visível nas telas de campo (D-733).
- Por quê: são os estados que o usuário de campo mais vê.
- Como verificar: teste de componente da tela para cada estado; os cinco estados aparecem na comparação lado a lado com o Paper (ENG-165).

**ENG-060 · Dinheiro só para quem pode ver.** Valor em R$ só renderiza se `autorizar(..., 'ver_valores')` permitir (D-054). A checagem fica no contêiner, não no componente.
- Por quê: D-054.
- Como verificar: teste de tela por perfil (gerente vê, funcionário não vê).

**ENG-061 · Todo número abre o detalhe.** Número exibido em indicador, tabela ou cartão leva ao seu detalhe (D-164).
- Por quê: D-164; confiança no cálculo.
- Como verificar: checklist de revisão de tela.

**ENG-062 · Textos de tela em pt-BR, num lugar só por funcionalidade.** Textos visíveis (rótulos, mensagens, vazios) ficam no componente ou num arquivo `textos.ts` da funcionalidade, sempre com termos do glossário. Mensagens de erro vêm do catálogo de mensagens (ENG-154).
- Por quê: revisão de vocabulário rápida; sem mistura de termos.
- Como verificar: revisão.

---

## 6. Dados e Supabase

**ENG-070 · Migrations versionadas, pequenas e revisáveis.** Toda mudança de banco é um arquivo em `supabase/migrations/AAAAMMDDHHMMSS_descricao_em_portugues.sql`, criado com `supabase migration new`. Uma migration trata **um assunto**, **não tem comentário** (ENG-199) e é **só para frente**. O porquê vai no **nome do arquivo** e no **PR**: as migrations do schema `central` se chamam `AAAAMMDDHHMMSS_central_<assunto>.sql`, com a decisão principal no fim quando houver (ex.: `20261210120000_central_cria_livro_de_eventos_d707.sql`); `COMMENT ON` também não é usado para explicar o porquê, porque a descrição das tabelas vive no modelo de dados (spec 0003). Só para frente quer dizer: migration já aplicada nunca é editada; corrigir é escrever outra. Aplicação em homologação e produção só por pipeline, nunca à mão (D-731). O **MCP do Supabase serve só para consultar** e entender o banco (estrutura, advisors, logs); nenhuma mudança de banco é aplicada por ele (decisão do dono, [seção 18](#18-pontos-para-o-dono)).
- Por quê: D-731; revisão possível pelo dono e por agente.
- Como verificar: (alvo) passo do CI que falha se um arquivo de migration já presente na `main` foi alterado; `pnpm verificar:migrations` (job `banco`) recusa migration nova com versão menor ou igual à última da `main` e diz qual arquivo renomear; job `banco` aplica todas as migrations numa réplica limpa (já existe); `scripts/verificar-comentarios.mjs` falha com `--` ou `/*` fora de texto nas migrations `*_central_*.sql` e `*_migracao_*.sql` (passo `qualidade`); revisão recusa mudança de banco sem arquivo de migration no PR.

**ENG-071 · RLS sempre.** Toda tabela do schema `central` tem RLS ligado e ao menos uma política de leitura por vínculo (ADR 0009). Toda tabela com dado de fazenda tem `fazenda_id` (modelo §1).
- Por quê: o RLS é a barreira final mesmo com erro no código (D-714).
- Como verificar: (alvo) teste SQL em `supabase/tests/` que falha se existir tabela em `central` com `relrowsecurity = false`; `get_advisors` de segurança sem alerta no schema `central`.

**ENG-072 · Escrita só pelas Edge Functions.** As tabelas do `central` não têm política de `insert`/`update`/`delete` para `anon` e `authenticated` (D-825). As Edge Functions escrevem com credencial de servidor **depois** de validar (contratos), autorizar e aplicar (domínio).
- Por quê: D-705, D-825.
- Como verificar: teste de RLS por perfil (ENG-104) tenta escrever direto e espera recusa; teste de cada Edge Function confirma que `autorizar` é chamado antes de gravar.

**ENG-073 · Sem DELETE em dado de negócio.** Eventos são anulados (D-709) e cadastros inativados (D-826). As tabelas de negócio têm trigger que recusa `DELETE` e `REVOKE DELETE` para todos os papéis de aplicação. O livro de eventos também recusa `UPDATE` (exceto a coluna de situação, pelos caminhos previstos).
- Por quê: D-826, ADR 0007, auditoria (D-216).
- Como verificar: teste SQL tenta `DELETE` e `UPDATE` com cada papel e espera erro.

**ENG-074 · Nomes do schema `central`.** Tabelas e colunas em português, `snake_case`, **singular** (`lote`, `evento`, `vinculo_fazenda`); PK `id uuid`; FK `<entidade>_id`; datas de negócio `date` com nome de negócio (`dia_fato`), datas técnicas `timestamptz` com sufixo `_em` (`registrado_em`); unidades e tipos numéricos do modelo §1. Restrições nomeadas: `<tabela>_<coluna>_fk`, `<tabela>_<colunas>_uq`, `<tabela>_<regra>_ck`.
- Por quê: D-824, glossário.
- Como verificar: revisão da migration; (alvo) teste SQL que lista colunas `timestamp` sem fuso ou nomes em inglês no `central`.

**ENG-075 · Índices conscientes.** Toda FK tem índice; toda coluna usada em política RLS (`fazenda_id`, vínculos) tem índice; consultas de carteira (gestor e diretoria) são medidas com `EXPLAIN` na fazenda sintética grande (ENG-081).
- Por quê: o RLS por vínculo fica lento na carteira sem índice (ADR 0009, "Vigiar").
- Como verificar: (alvo) teste SQL que acusa FK sem índice no `central`; advisors de desempenho do Supabase sem alerta novo; o PR de consulta pesada anexa o `EXPLAIN`.

**ENG-076 · Tipos gerados conferidos no CI.** Depois de aplicar as migrations na réplica, o CI roda `supabase gen types typescript --schema central` e falha se o resultado for diferente de `packages/contratos/src/banco.gerado.ts`.
- Por quê: D-731; tipo do banco nunca à mão (ENG-038).
- Como verificar: (alvo) passo no job `banco`.

**ENG-077 · Sem FK para o schema antigo.** O `central` não referencia tabelas do schema antigo; só o script de migração das 15 fazendas lê os dois (ADR 0005).
- Por quê: os dois modelos não podem se misturar.
- Como verificar: (alvo) teste SQL que falha com FK de `central` para fora de `central`/`auth`; (alvo) lint proíbe `.from('<tabela antiga>')` no código da Central.

**ENG-078 · `SECURITY DEFINER` é exceção.** Função `SECURITY DEFINER` no `central` só com `SET search_path = ''`, nomes qualificados por schema e uma linha no registro versionado `supabase/SEGURANCA.md` (função, motivo, decisão D-xxx, PR que a criou), além da justificativa no PR. Nada de comentário na função (ENG-199).
- Por quê: o advisor já aponta 31 no schema antigo (ADR 0009); cada uma é um furo potencial no RLS. O registro deixa a lista inteira num lugar só, fácil de auditar.
- Como verificar: (alvo) teste SQL lista as funções `SECURITY DEFINER` do `central` e compara com as funções de `supabase/SEGURANCA.md`; função fora do registro ou registro sem função faz o CI falhar; advisors sem alerta.

**ENG-079 · Integridade no banco, regra no domínio.** O banco garante chaves, `NOT NULL`, `CHECK` de formato e unicidade; regra de negócio pesada fica no domínio (ADR 0006, item 5). Trigger só para auditoria, bloqueio de DELETE e campos técnicos.
- Por quê: regra no SQL não roda offline.
- Como verificar: revisão da migration.

**ENG-080 · Auditoria em toda escrita.** Toda criação, edição, inativação e anulação grava autor, origem (`app_campo`, `central`, `api`, `agente`, `ia_sugerido`...), data e antes/depois (D-216, D-218, modelo §7.1).
- Por quê: D-216.
- Como verificar: teste de cada Edge Function confere a linha de auditoria; teste SQL confere que as tabelas de cadastro têm o trigger de auditoria.

**ENG-081 · Seeds de teste realistas e anônimos.** `supabase/seed/` tem: (a) uma fazenda típica (2 a 10 mil cabeças, D-018) para desenvolvimento e e2e; (b) um gerador da fazenda grande (30 mil cabeças, 300 pastos, anos de eventos, D-232) para desempenho. Dados **sintéticos e determinísticos** (semente fixa), nomes fictícios, nenhum dado real de cliente.
- Por quê: testes e protótipos com dado realista (inventário §10), sem expor dado pessoal (ENG-176).
- Como verificar: revisão; `gitleaks` no job `verificacoes-rapidas` (passo do `gitleaks`) (obrigatório na `main`); (alvo) regra que procura CPF/telefone válidos nos seeds.

**ENG-082 · Nada de produção no desenvolvimento.** Desenvolvimento usa projeto Supabase de **teste** ou branch do Supabase; ensaios de migração rodam em branch, nunca na produção (ADR 0005, `AGENTS.md`).
- Por quê: proteger as 15 fazendas em uso.
- Como verificar: o build recusa chave de servidor no front (já existe, `scripts/verificar-env.mjs`); revisão.

**ENG-083 · Consultas com colunas explícitas.** Leitura pelo Supabase lista as colunas (`select('id, nome, ...')`), nunca `select('*')`, e pagina listas que podem crescer.
- Por quê: desempenho no Android de entrada (D-743) e não vazar coluna nova sem querer.
- Como verificar: (alvo) lint procura `select('*')` e `select()` sem argumento em `apps/central/**`.

**ENG-084 · Toda tabela nova exige o segundo fator da equipe Máxima.** Toda tabela do `central` (menos a própria linha em `equipe_maxima`, que o app lê com `aal1` para saber que deve pedir o código) e toda tabela da `migracao` ou da `seguranca` que `authenticated` possa ler nasce com a política **restritiva** `exige_segundo_fator_da_equipe_maxima`, na mesma migration que cria a tabela: `CREATE POLICY exige_segundo_fator_da_equipe_maxima ON <schema>.<tabela> AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT central.sessao_cumpre_o_segundo_fator()));`. A política vale para leitura; a escrita direta já é negada (ENG-072) e a Edge Function confere o `aal` antes de gravar com `service_role` (`_compartilhado/manipulador.ts`). View exposta a `authenticated` nesses schemas é `security_invoker`, para não passar por cima do RLS. Exceção nova à regra só com decisão do dono e com o teste ajustado no mesmo PR.
- Por quê: D-740, ENG-178. A política restritiva criada pela migration da #400 cobre só as tabelas que existiam quando ela rodou; sem esta regra, uma tabela nova ficaria legível pela equipe Máxima só com a senha.
- Como verificar: job `banco`: `supabase/tests/central_exige_segundo_fator.sql` lista toda tabela desses schemas sem a política (restritiva, de leitura, para `authenticated` e chamando `central.sessao_cumpre_o_segundo_fator()`) e falha se a lista não estiver vazia; o próprio teste cria tabelas sem a política e com uma política errada para provar que a trava pega.

---

## 7. Offline

As regras abaixo valem **para qualquer motor** de sincronização; o motor é a evolução da fila própria (ADR 0008, D-894). Critério de aprovado: nenhum lançamento perdido nem duplicado (D-897).

**ENG-090 · O id do evento é a chave de idempotência.** O aparelho gera o `id` (uuid v7) do evento uma vez só e o reenvia igual em toda nova tentativa. O servidor, ao receber um id já gravado, devolve o mesmo resultado e não grava de novo.
- Por quê: com sinal ruim o envio se repete; evento duplicado vira cabeça ou consumo em dobro.
- Como verificar: teste de contrato da Edge Function envia o mesmo evento duas vezes e confere uma gravação só e a mesma resposta; restrição de unicidade no `id`.

**ENG-091 · Todo evento leva a versão das entidades.** O evento carrega `versoes_conhecidas` de toda entidade que ele afeta (lote, pasto, item de estoque; D-713). Versão diferente no servidor manda o evento para **revisão** (D-206), nunca sobrescreve em silêncio.
- Por quê: conflito entre aparelhos tem de aparecer para o admin ou o consultor (D-207).
- Como verificar: o esquema Zod do evento exige `versoes_conhecidas`; teste e2e de conflito entre dois aparelhos (ENG-106).

**ENG-092 · Data do fato no dia da fazenda.** `dia_fato` é calculado pelo módulo de datas do domínio com o fuso **da fazenda** (D-710, D-730), nunca pelo fuso do aparelho. `registrado_em` é o instante UTC do aparelho; `sincronizado_em` é o do servidor.
- Por quê: celular com fuso errado ou relógio adiantado não pode mudar o dia do fato.
- Como verificar: teste do módulo de datas; teste e2e com o navegador em outro fuso (`timezoneId` do Playwright).

**ENG-093 · Esquema do payload versionado.** Mudança no formato de um evento cria nova `payload_versao`; o servidor aceita todas as versões que ainda podem estar em aparelhos e converte para a atual no domínio. Versão antiga demais recebe a resposta "atualize o app", e o evento **continua guardado** no aparelho.
- Por quê: aparelho fica dias offline (D-209) com versão antiga do app (ADR 0006, "Vigiar").
- Como verificar: teste de contrato com um exemplo salvo de **cada** `payload_versao` suportada.

**ENG-094 · Migração do banco local sem perda.** Toda mudança no banco local é uma nova versão com passo de migração escrito, **nunca destrutiva**: não apaga tabela com eventos pendentes, não limpa dados para "começar do zero".
- Por quê: o evento pendente no celular é o único registro daquele fato.
- Como verificar: teste que cria o banco local em **cada versão anterior** suportada, com eventos pendentes, roda a migração e confere que todos continuam lá (com `fake-indexeddb`, já instalado).

**ENG-095 · Nunca perder dado.** Evento pendente só sai da fila local depois da **confirmação do servidor com o id**. Erro de validação no servidor não apaga o evento: ele fica marcado como recusado, visível para o usuário, com o motivo (D-206). Sair da conta, trocar de fazenda ou limpar cache com pendências exige confirmação explícita.
- Por quê: o offline do app atual só ficou estável depois de muitos incidentes (ADR 0008).
- Como verificar: testes e2e offline: desligar a rede no meio do envio, fechar o app, reabrir e conferir; teste de "sair com pendência".

**ENG-096 · Ordem determinística.** A foto atual é recalculada ordenando eventos por `dia_fato` e, no empate, pelo `id` (uuid v7, ordenável). A mesma lista de eventos produz sempre a mesma foto, no aparelho e no servidor.
- Por quê: lançamento atrasado (D-093) e eventos com a mesma data (ADR 0007, "Vigiar").
- Como verificar: teste de propriedade no domínio (embaralhar a entrada e conferir a mesma foto).

**ENG-097 · Armazenamento vigiado.** O app pede armazenamento persistente, mede o espaço usado e avisa antes do limite (D-729). Fotos e áudios são comprimidos e enviados em segundo plano (D-729).
- Por quê: Android de entrada com pouca memória (D-230).
- Como verificar: teste do aviso de armazenamento; e2e de envio de foto em segundo plano.

**ENG-098 · Sincronização observável.** Cada envio registra, para o painel de saúde (D-733): aparelho, versão do app, última sincronização, tamanho da fila e falhas.
- Por quê: D-733; o consultor diagnostica a fazenda sem ligar para o time (D-802).
- Como verificar: teste da Edge Function de sincronização confere o registro.

---

## 8. Testes

**ENG-100 · Pirâmide.**

| Nível | O quê | Ferramenta | Meta |
|---|---|---|---|
| Unidade | domínio (regras, cálculos, eventos, autorização, datas) | Vitest | **≥ 90%** de linhas e ramos no `@central/dominio` (D-734) |
| Contrato | cada Edge Function e cada versão de payload | Vitest/Deno test | 100% das funções e versões |
| Banco | RLS por perfil, triggers, integridade | SQL em `supabase/tests/` (job `banco`) | 100% das tabelas do `central` |
| Componente | componentes e telas nos seus estados | Vitest + Testing Library | estados de ENG-059 |
| a11y | componentes e telas | axe no Storybook e nos e2e (Playwright) | zero violações sérias/críticas |
| Ponta a ponta | fluxos principais, offline | Playwright (Android de entrada emulado) | fluxos de campo da v1 |

- Por quê: muito teste barato embaixo, poucos e2e caros em cima.
- Como verificar: CI (seção 9); limite de cobertura do `@central/dominio` ≥ 90% no Vitest (D-734, `pnpm test:dominio`); (alvo) `apps/central` ≥ 70% de linhas de código novo, decisão do dono.

**ENG-101 · TDD no domínio.** Regra e cálculo de domínio nascem do teste: primeiro o teste que falha, escrito a partir da decisão D-xxx ou da fórmula (seções 8 a 15 do registro; D-721), depois o código. Cada cálculo tem casos normais, casos-limite (zero, vazio, máximo, sem pesagem) e o caso de erro.
- Por quê: D-721 põe os testes como garantia de que os números estão certos; não há casos de ouro da Máxima.
- Como verificar: revisão (o PR de regra traz o teste e cita a decisão no nome do `describe`, ex.: `describe('D-083 · instrução de cocho', ...)`); cobertura do domínio.

**ENG-102 · Teste descreve comportamento em português.** Nome de teste diz o comportamento esperado em português (`'recusa distribuição em lote encerrado'`), testa pela API pública e não pela implementação.
- Por quê: o dono lê os testes de regra (D-736).
- Como verificar: revisão.

**ENG-103 · Teste de contrato da API.** Cada Edge Function tem testes de: entrada válida, entrada inválida (resposta 400 com códigos de erro), sem autenticação (401), sem permissão (403), idempotência (ENG-090) e o formato exato da resposta. A API `/v1` também tem o documento OpenAPI conferido contra os esquemas (D-742).
- Por quê: celular, API, MCP e IA dependem do mesmo contrato.
- Como verificar: job `edge-functions` do CI (`deno task testar`), obrigatório na `main`; (alvo) OpenAPI da `/v1` conferido contra os esquemas.

**ENG-104 · Testes de RLS perfil a perfil.** Para cada tabela do `central` e cada perfil (usuário da fazenda, dono do cliente, consultor responsável e secundário, gestor da região, diretoria, diretoria técnica, sem vínculo, anônimo), um teste confere o que pode ler e que **não** consegue escrever direto. Há teste que compara a matriz do `autorizar` do domínio com o RLS no escopo de fazendas (ADR 0009).
- Por quê: D-734, ADR 0009 item 7.
- Como verificar: job `banco` do CI (já existe para o legado; estender ao `central`).

**ENG-105 · 2FA testado.** Teste de RLS confere que a equipe Máxima sem segundo fator (sessão `aal1`) não lê dado de cliente (D-740), e toda tabela tem a política do segundo fator (ENG-084).
- Por quê: D-740.
- Como verificar: job `banco`.

**ENG-106 · Testes offline ponta a ponta.** Fluxos de campo da v1 rodam no Playwright com perfil de Android de entrada (tela 360 × 800, CPU 4× mais lenta, rede lenta) e incluem: lançar sem rede, fechar e reabrir o app, sincronizar; conflito entre dois aparelhos no mesmo lote; sete dias offline com centenas de eventos; sinal caindo durante o envio; reenvio; atualização do app com fila pendente; fazenda grande (D-232). Critério: **nenhum lançamento perdido nem duplicado** (D-896, D-897). Escritos junto com o código do módulo de campo, não depois.
- Por quê: D-734; o offline é validado por estes testes, sem prova de conceito separada (D-893).
- Como verificar: job `central-campo` do CI (prova offline do campo no navegador, D-990), **obrigatório** na `main`; o E2E da Central no job `verificacoes-rapidas` confere abrir sem rede. O e2e do PWA legado (`pnpm test:e2e:pwa`) segue fora do CI.

**ENG-107 · Garantia visual pela revisão, sem fotos automáticas.** Não se adota regressão visual automática: nada de capturas de referência no CI nem comparação de imagem (Playwright, Chromatic, Argos), por decisão do dono. A garantia de que a tela ficou igual ao Paper é a **comparação lado a lado no PR de tela** (ENG-165): celular (360 × 800) e PC (1440 × 900), tema claro e escuro, com dados do seed. Quando um componente de `@central/ui` muda de aparência, o PR traz a captura do Storybook antes e depois. O Playwright continua para e2e e offline (ENG-106).
- Por quê: decisão do dono (seção 18); diferença entre código e Paper continua sendo bug (ENG-164).
- Como verificar: checklist de revisão de tela; o revisor-agente devolve PR de tela sem as capturas lado a lado.

**ENG-108 · Dados de teste realistas e anônimos.** Testes e e2e usam os seeds (ENG-081) ou fábricas do domínio (`criarLoteDeTeste({...})`) com valores plausíveis (cabeças, kg, g/cab/dia reais), nunca "lorem ipsum", `foo` ou dado real de cliente.
- Por quê: valor plausível pega erro de unidade e de escala.
- Como verificar: revisão; ENG-176.

**ENG-109 · Teste determinístico.** Sem `sleep`/espera fixa, sem depender da hora real, da ordem de execução ou da rede externa. Relógio e ids injetados (ENG-023); e2e espera por estado visível, não por tempo.
- Por quê: teste instável faz o time ignorar o vermelho.
- Como verificar: (alvo) lint proíbe `waitForTimeout` e `setTimeout` em testes; teste que falha de forma intermitente vira ticket no Traycer com prioridade alta e é colocado em quarentena no mesmo dia.

**ENG-110 · O que não testar.** Não se escreve teste para: internals do shadcn/Radix ou de bibliotecas; tipos (o `tsc` cobre); getters e mapeamentos triviais; snapshot do DOM inteiro (proibido, quebra por qualquer coisa); detalhes de implementação (nome de função privada, número de renderizações).
- Por quê: teste que não pega bug custa revisão e manutenção.
- Como verificar: revisão.

**ENG-111 · Bug corrigido vem com teste.** Toda correção de bug traz o teste que falhava antes da correção.
- Por quê: o mesmo bug não volta (o offline teve 22 `fix(outbox)`, ADR 0008).
- Como verificar: revisão; commit `fix` sem teste é devolvido, salvo justificativa.

**ENG-112 · Teste nunca fala com produção.** Testes usam valores fictícios de ambiente (como já faz o `vitest.config.ts`), réplica local do banco ou branch do Supabase.
- Por quê: `AGENTS.md`; proteger as fazendas em uso.
- Como verificar: CI usa só valores fictícios (já existe); revisão.

**ENG-113 · O esperado vem da decisão, não da implementação.** **Boa prática no modo entrega, não bloqueia (D-1025).** O valor esperado de um teste sai da decisão D-xxx, da fórmula ou de uma conta feita à parte (à mão, na planilha da Máxima, no app atual), nunca de constante, função ou fixture do módulo testado. Não contam como prova: comparar duas constantes do mesmo arquivo; inserir um valor e conferir o mesmo valor; conversor que não converte, provado só pelo número da versão; `toBeTruthy` ou `typeof` onde a decisão diz o valor; expressão regular que casa com qualquer mensagem; lista vazia num teste que diz que um botão de linha sumiu. Pergunta obrigatória: "se eu quebrar a regra, este teste falha?". Teste que passaria com a regra quebrada não conta como cobertura.
- Por quê: na auditoria por amostra de 09/12/2026, 9 de 10 tickets tinham teste espelho (ex.: o contrato D-963 do E14 comparava duas constantes que a tela nem usava; o prazo de 15 dias do E16 era inserido e lido de volta).
- Como verificar: revisão (ENG-234); o revisor aponta a linha e diz como quebrar a regra sem quebrar o teste.

**ENG-114 · Regra em mais de um lugar tem teste de paridade.** **Boa prática no modo entrega, não bloqueia (D-1025).** A regra fica no domínio (ENG-002, D-993). Quando ela precisa existir também em outra camada (SQL de uma função ou de uma política de RLS, por desempenho ou segurança), essa cópia tem um **teste de paridade**: a mesma tabela de casos roda contra o domínio e contra a cópia, com o mesmo resultado. A tela não reimplementa regra: chama a função do domínio (ENG-028). O texto de um código de erro ou de situação vem de um lugar só (ENG-154).
- Por quê: na auditoria, TS e SQL discordavam no autor desativado (C1, C5), a T-403 tinha uma cópia própria da regra de decisão (C4), o padrão da matriz vivia em três lugares (B6) e "desvio" tinha três definições na mesma exportação (E16).
- Como verificar: revisão pergunta "esta regra existe em outro lugar?"; o PR que cria ou muda a cópia traz o teste de paridade (pgTAP com os mesmos casos do teste do domínio).

**ENG-115 · "Igual ao servidor" se prova pelo caminho real.** **Boa prática no modo entrega, não bloqueia (D-1025).** Teste que afirma que a tela, o aparelho ou o PDF mostram o que o servidor decidiu usa o caminho real: o leitor real sobre o banco local do CI (jobs `central-acesso` e `central-campo`). Não valem: injetar campo que o banco não emite, marcar fixture de exemplo como `origem: 'real'`, servidor falso que sempre responde sucesso, abrir a tela pela URL quando o perfil do teste não tem link até ela.
- Por quê: na auditoria, a T-543 foi testada com um `sincronizadoEm` que nenhuma migration emite (C4.1); "leitor real" foi cumprido com fixture (E8, B6, E14); a T-543 abre pela URL e o capataz da D-967 não tem link até ela (C4).
- Como verificar: critério de aceite com "leitor real" ou "igual ao servidor" pede o teste num job com o banco local (ENG-146); revisão (ENG-234).

---

## 9. Qualidade contínua no CI

**ENG-120 · O que bloqueia o PR.** O PR só entra na `main` com tudo verde:

| Verificação | Hoje | Alvo para o código da Central |
|---|---|---|
| Tipos (`tsc -b`) | ✅ bloqueia (job `qualidade`), com `tsconfig.base.json` estrito nos pacotes e no `apps/central` (ENG-035); `deno check` das functions no job `edge-functions` | — |
| Lint | ✅ **bloqueia** nos caminhos novos (`pnpm lint:central`, `--max-warnings 0`); o legado segue informativo (D-735) | — |
| Formato | ✅ bloqueia (`pnpm formatar:conferir`) | — |
| Comentários no código | ✅ bloqueia (`pnpm verificar:comentarios`, ENG-199) | — |
| Testes unitários e de componente | ✅ bloqueia (job `testes`: legado, domínio, aplicação e app da Central) | — |
| Cobertura | ✅ piso global do legado 62/54/64/64; `@central/dominio` ≥ 90% (D-734) | + `apps/central` ≥ 70% |
| Fronteiras da ADR 0010 | ✅ bloqueia (job `verificacoes-rapidas` (passo `pnpm arquitetura`), `dependency-cruiser`) | — |
| Banco: migrations numa réplica limpa + testes SQL | ✅ bloqueia (job `banco`), com tipos gerados conferidos (ENG-076) | + RLS do `central` perfil a perfil (ENG-104), migration antiga alterada (ENG-070) |
| Ordem das migrations | ✅ bloqueia (job `banco`, `pnpm verificar:migrations`) | — |
| Contrato das Edge Functions | ✅ bloqueia (job `edge-functions`) | + OpenAPI da `/v1` (ENG-103) |
| Build | ✅ bloqueia (job `build`) | — |
| Orçamento de desempenho | ✅ JS inicial da Central ≤ 250 KB comprimido (job `build`, D-743) | + abertura ≤ 3 s no Android de entrada simulado (D-743) |
| Acessibilidade automática | ⚠️ axe nas histórias do Storybook, temas claro e escuro (job `verificacoes-rapidas`) | + `jsx-a11y` e axe nos e2e sem violação séria (ENG-053) |
| Regressão visual | ❌ não existe | **não adotada**, decisão do dono; a garantia visual é a comparação lado a lado no PR (ENG-107, ENG-165) |
| E2E da Central | ✅ bloqueia: acesso e casca (job `central-acesso`), abrir sem rede (job `verificacoes-rapidas`) e prova offline do campo (job `central-campo`, D-990) | — |
| Actions fixadas pelo SHA (D-1004) | ✅ bloqueia (passo `qualidade`, `pnpm verificar:actions`) | — |
| Segredos (`gitleaks`) | ✅ bloqueia (job `verificacoes-rapidas` (passo do `gitleaks`)) | — |
| Auditoria de dependências (`pnpm audit --prod`) | ✅ bloqueia (passo `qualidade`) | — |
| Revisão registrada no PR | ❌ não existe: a proteção da `main` pede 0 aprovações e não há `CODEOWNERS`; o parecer do revisor fica só no Traycer | a definir: onde o parecer de ENG-135 (APPROVE/REQUEST_CHANGES no SHA) fica registrado |
| Descrição do PR | ❌ não existe modelo nem check | modelo `.github/pull_request_template.md` e check de ticket e decisões (ENG-134) |
| Commits | ❌ não existe | bloqueia (ENG-131); tamanho do PR **sem limite**, decisão do dono (ENG-132) |

- **Obrigatório** quer dizer verde **quando o job roda**. Os jobs com filtro de caminhos (job `mudancas`) só rodam quando o PR mexe nos caminhos deles; quando são pulados, o GitHub conta o check obrigatório como verde. Um PR só de docs, por exemplo, pula `banco`, `arquitetura` e os E2E.
- Por quê: D-734, D-743; o dono revisa regra de negócio e tela, não formatação (D-800).
- Como verificar: proteção da branch `main` no GitHub exige os jobs acima como obrigatórios. Cada linha "alvo" vira uma tarefa de CI antes da primeira tela da Central.

**ENG-121 · Tempo máximo do CI.** O PR recebe a resposta completa em **até 15 minutos**. Os jobs correm em paralelo; job que passar de 10 minutos é dividido ou otimizado (cache do pnpm, do Playwright e da imagem do banco; testes em shards).
- Por quê: com agentes abrindo muitos PRs, CI lento vira fila.
- Como verificar: `timeout-minutes` de cada job (hoje de 5 a 30; o job `central-acesso` tem 30); revisão mensal do tempo médio nos Actions.

**ENG-122 · Vermelho na `main` para tudo.** Se a `main` quebrar, a prioridade é consertar ou reverter, antes de qualquer outro PR.
- Por quê: a `main` vai para produção (o app atual) e para homologação (Central atrás de flag).
- Como verificar: proteção de branch; revisão.

**ENG-123 · Sem pular verificação.** Proibido `--no-verify`, `continue-on-error` em passo bloqueante, `test.skip`/`it.only` commitados e **qualquer diretiva para calar verificação**: `eslint-disable` (em qualquer forma), `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` e `deno-lint-ignore`. Se uma regra não serve num caso, muda-se a **configuração** do lint (bloco `files` no `eslint.config.js`), com a justificativa no PR e aprovação do coordenador (ENG-124, D-924).
- Por quê: verificação pulada é bug adiado; exceção na configuração fica visível e revisada num lugar só.
- Como verificar: `linterOptions: { noInlineConfig: true }` no `eslint.config.js` dos caminhos novos; `@typescript-eslint/ban-ts-comment` ligada; (alvo) lint `no-only-tests`; `scripts/verificar-comentarios.mjs` (ENG-199) recusa essas diretivas, que são comentários; revisão do `ci.yml`.

**ENG-124 · O CI é código revisado.** Mudança em `.github/workflows/`, `eslint.config.js`, `tsconfig*`, `vitest.config.ts` ou nos limites de cobertura e desempenho exige aprovação do coordenador durante a construção (D-924), e limite só **sobe** (nunca desce sem decisão registrada).
- Por quê: é a forma mais fácil de "passar" sem cumprir a regra.
- Como verificar: (alvo) `CODEOWNERS` com o dono nesses caminhos.

---

## 10. Git e PR

**ENG-130 · Branches curtas a partir da `main`.** Uma branch por tarefa, nomeada `<tipo>/<assunto-em-kebab-case>` (ex.: `feat/dominio-instrucao-de-cocho`); agentes do Orca podem usar o prefixo do usuário (`jvsurmano123/<assunto>`). Vida máxima de uma branch: **3 dias úteis**; o resto vai atrás de flag (D-732).
- Por quê: sem branch longa (D-732); conflito pequeno.
- Como verificar: revisão; branch aberta há mais de 3 dias úteis aparece no relatório do coordenador.

**ENG-131 · Conventional Commits em pt-BR.** `tipo(escopo): descrição` com o **tipo em inglês** (`feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`, `chore`), o **escopo** igual ao pacote ou funcionalidade (`dominio`, `ui`, `banco`, `campo-distribuicao`) e a **descrição em português**, minúscula, sem ponto final, dizendo o que muda. Cite D-xxx, T-xxx ou ENG-xxx quando houver. Ex.: `feat(dominio): instrução de cocho por categoria (D-083)`.
- Por quê: histórico legível e changelog automático; já é o padrão do repositório.
- Como verificar: (alvo) `commitlint` no CI com `@commitlint/config-conventional` e escopos permitidos.

**ENG-132 · PR faz uma coisa só, sem limite de linhas.** Um PR faz **uma coisa**. Não há limite de linhas (decisão do dono, ciente de que PR grande demora mais a revisar). Em troca: o autor organiza o PR em **commits legíveis**, cada um com um passo coerente (ex.: domínio → contratos → banco → function → tela), e a descrição diz **onde o dono deve focar** (regra de negócio e telas, D-800), apontando arquivos ou commits. O revisor-agente revisa o PR inteiro.
- Por quê: o dono é o gargalo de revisão (D-800); com PR grande, o foco indicado e os commits legíveis são o que tornam a revisão possível.
- Como verificar: revisão; PR sem a seção "Onde focar" (ENG-134) ou com commits do tipo "ajustes" e "wip" é devolvido.

**ENG-133 · Um PR não mistura tipos.** Refatoração, formatação, atualização de dependência e funcionalidade vão em PRs separados.
- Por quê: revisão de regra de negócio não pode ficar escondida atrás de 300 linhas de formatação.
- Como verificar: revisão.

**ENG-134 · Descrição padrão do PR.** Todo PR usa o modelo:

```markdown
## O que muda
<uma ou duas frases, linguagem simples>

## Por quê
Ticket no Traycer: <título> · Decisões: D-xxx, ADR xxxx · Telas: T-xxx (prancheta aprovada no Paper)

## Onde focar na revisão
<arquivos ou commits com regra de negócio e telas que o dono deve ler; o resto fica com o revisor-agente>

## Como verifiquei
- [ ] testes (quais) · [ ] e2e · [ ] lado a lado com o Paper (tela) · [ ] rodei o app (captura de tela em celular e PC)

## Riscos e o que fica para depois
<ou "nenhum">

## Checklist
<colar docs/engenharia/checklist-revisao.md>
```
- Por quê: o revisor (agente ou dono) sabe o que procurar.
- Como verificar: (alvo) `.github/pull_request_template.md` com este modelo; revisão recusa PR sem as decisões citadas.

**ENG-135 · Revisão por agente revisor independente.** **No modo entrega (D-1024, D-1025):** o PR entra com o CI verde. O revisor só segura, numa rodada, o PR que toca migration, RLS, auth ou Edge Function, e só por segurança ou perda de dado. Os outros ele lê depois do merge e abre correção se achar algo grave. Todo PR passa pela revisão de um agente revisor que não escreveu o código (`traycer-review`), com este manual e o checklist (D-736, D-800). O revisor aponta as regras ENG feridas e dá o parecer APPROVE ou REQUEST_CHANGES no SHA revisado. Durante a construção, o dono delegou ao coordenador a aprovação dos PRs, inclusive os de regra de negócio e de tela (D-924). O dono pode pedir para revisar qualquer PR antes do merge.
- Por quê: D-736, D-800, D-924.
- Como verificar: parecer APPROVE do revisor no SHA do merge, com a tabela de ENG-234; a proteção da `main` exige os checks obrigatórios (strict, enforce_admins) e nenhuma aprovação no GitHub.

**ENG-136 · Autor revisa o próprio PR antes.** Antes de pedir revisão, o autor (agente ou pessoa) lê o diff inteiro, roda o checklist e confere que o CI está verde.
- Por quê: poupa o tempo do dono.
- Como verificar: checklist marcado no PR.

**ENG-137 · Autoria configurada.** Commits saem com o autor configurado no repositório; commits de agente levam a linha `Co-Authored-By` do agente. Sem commit em nome de outra pessoa.
- Por quê: rastreabilidade de quem fez o quê.
- Como verificar: revisão do histórico.

**ENG-138 · Merge por squash com título convencional.** O PR entra na `main` por squash (ou merge, se for o padrão adotado pelo dono), com o título no formato de ENG-131. Branch apagada depois do merge.
- Por quê: um commit por mudança na `main`, fácil de reverter.
- Como verificar: configuração do repositório.


**ENG-139 · Toda tarefa é um ticket no Traycer, e o PR o cita.** O trabalho da Central nasce como **ticket** num épico do Traycer (brief → Core Flows → plano técnico → tickets); um ticket vira **um PR**, e a descrição do PR traz o título do ticket e as decisões cobertas. O GitHub guarda só código, PRs e CI: não se abrem issues. Como o fluxo funciona: [`backlog-e-tarefas.md`](backlog-e-tarefas.md).
- Por quê: o dono acompanha o andamento pelo épico no Traycer, e cada PR aponta para o critério de aceite que precisa cumprir.
- Como verificar: revisão recusa PR sem o ticket do Traycer e as decisões citadas (ENG-134).

**ENG-234 · A revisão parte da decisão, não do diff.** **Suspensa no modo entrega (D-1024, D-1025).** O revisor não monta a tabela do parecer. Ele só segura PR que toca migration, RLS, auth ou Edge Function, e só por segurança ou perda de dado, numa rodada. Antes do parecer (ENG-135), o revisor monta para o ticket a tabela **comportamento esperado × teste × veredito**: primeiro lista os comportamentos a partir das decisões D-xxx e dos critérios de aceite, sem olhar os testes; depois lê o corpo de cada teste e classifica em coberto, parcial, fraco (ENG-113, ENG-114, ENG-115, ENG-223) ou sem teste, e anota toda divergência entre decisão e código. APPROVE quando cada critério de aceite está coberto ou virou ticket filho registrado, e cada divergência entre decisão e código foi corrigida ou virou ticket filho. REQUEST_CHANGES fica para segurança, perda de dado ou quebra. A tabela vai no parecer.
- Por quê: na auditoria por amostra de 09/12/2026, só 47% dos comportamentos entregues tinham teste que provava a regra, e os 10 tickets auditados, todos revisados e aprovados, tinham código que divergia da decisão.
- Como verificar: o parecer traz a tabela; o coordenador não faz merge nem fecha ticket sem ela.
---

## 11. Definição de Pronto (DoD)

Um trabalho só está **pronto** quando cumpre a lista do seu tipo **e** o CI está verde.

**ENG-140 · Tela.** **No modo entrega (D-1024, D-1025), a prancheta e as capturas lado a lado com o Paper não são exigidas;** a tela segue o `DESIGN.md` e o padrão das telas existentes.
- [ ] Prancheta T-xxx aprovada no Paper, citada no PR e no metadado `prancheta` da tela (ENG-161).
- [ ] Celular e PC, tema claro e escuro, iguais ao Paper (ENG-164), com valores extraídos do Paper (ENG-163).
- [ ] Os cinco estados (ENG-059) e o status de sincronização nas telas de campo.
- [ ] Só tokens semânticos; nenhum estilo solto (ENG-054, ENG-055).
- [ ] Acessível: teclado, leitor de tela, alvos ≥ 44 px, axe sem violação (ENG-053).
- [ ] Linha da tabela de paridade coberta (ENG-006).
- [ ] Atrás da flag do bloco (ENG-017).
- [ ] Testes de componente dos estados + e2e do fluxo principal.
- [ ] Dentro do orçamento de desempenho (ENG-185).
- [ ] Capturas lado a lado com o Paper no PR: celular e PC, claro e escuro (ENG-107, ENG-165); aprovação do coordenador (D-924, ENG-135).

**ENG-141 · Regra de negócio.**
- [ ] Decisão D-xxx citada; dúvidas viraram pergunta ao dono antes do código.
- [ ] Testes escritos primeiro (ENG-101), casos normais, limite e erro; cobertura do domínio ≥ 90%.
- [ ] Função pura, `Resultado` para erros de regra, sem dependência de plataforma (ENG-011, ENG-023, ENG-024).
- [ ] `VERSAO_REGRA` atualizada se a saída mudou (ENG-027).
- [ ] Termos do glossário; glossário atualizado se nasceu termo novo.
- [ ] Aprovação do coordenador (D-924, ENG-135).

**ENG-142 · Migration.**
- [ ] Um assunto, sem comentário (o porquê no nome do arquivo e no PR), só para frente (ENG-070, ENG-199).
- [ ] RLS ligado, leitura por vínculo, escrita direta negada, DELETE bloqueado (ENG-071 a ENG-073).
- [ ] Tabela nova com a política restritiva `exige_segundo_fator_da_equipe_maxima` (ENG-084).
- [ ] Índices de FK e de RLS; `EXPLAIN` se houver consulta de carteira (ENG-075).
- [ ] Testes SQL por perfil (ENG-104); advisors de segurança e desempenho sem alerta novo.
- [ ] Tipos gerados atualizados (ENG-076); seeds atualizados.
- [ ] Testada numa branch do Supabase antes de homologação.

**ENG-143 · Integração com serviço externo.**
- [ ] Atrás de adaptador próprio e trocável, chamado pela fila, com nova tentativa e cache do último resultado (D-720).
- [ ] Resposta do serviço validada com Zod (ENG-025).
- [ ] Tela mostra o último dado com aviso quando o serviço cai; o resto do sistema segue.
- [ ] Segredo nos secrets da Edge Function, nunca no front (ENG-170).
- [ ] Host do serviço na lista permitida (ENG-173); custo estimado dentro do teto (D-804).
- [ ] Teste com o serviço simulado (sucesso, erro, demora) e log estruturado das chamadas.

**ENG-144 · Componente do design system.**
- [ ] Existe no Paper (ENG-056), com valores extraídos de lá (ENG-163).
- [ ] História no Storybook com todos os estados (ENG-058) e axe sem violação.
- [ ] Sem regra de negócio e sem dado (ENG-050).

**ENG-145 · Ticket concluído.** **Suspensa no modo entrega (D-1024, D-1025).** Não há tickets filhos nem prova critério a critério: o agente entrega o módulo inteiro, e pronto = CI verde. Um ticket só passa para `status: 2` quando **cada critério de aceite tem a sua prova**: o teste (arquivo e nome) ou o job do CI, listada no relatório de quem implementou e conferida pelo revisor (ENG-234). O merge do PR não fecha o ticket. O que ficou para depois vira, na hora, um ticket filho com o que falta e o porquê; o pai fica em `status: 1` até o filho fechar.
- Por quê: na auditoria por amostra de 09/12/2026, 7 de 8 tickets marcados como concluídos tinham parte do escopo sem entrega (ex.: a migration do C4.1 ficou "para depois do C5" e o ticket fechou).
- Como verificar: o coordenador confere a tabela de ENG-234 antes de mudar o status.

**ENG-146 · Critério de aceite é um comportamento verificável.** **Suspensa no modo entrega (D-1024, D-1025).** Não há tickets filhos nem prova critério a critério: o agente entrega o módulo inteiro, e pronto = CI verde. Cada critério de aceite diz **o comportamento, a decisão que o origina e as camadas onde precisa valer** (domínio, servidor, banco, tela, aparelho). Ex.: "o gerente recebe a transferência depois de 2 dias sem resposta do capataz, contados pela hora do servidor (D-969): no servidor e na T-543". Não são critério: "os testes passam", "o CI fica verde", "o revisor aprova". Critério que depende de decisão "a confirmar" bloqueia o ticket até a decisão entrar no registro. Critério que contradiz uma decisão volta ao coordenador antes do código.
- Por quê: na auditoria, todas as correções tinham critério circular; o E8 fechou com um critério que dependia de decisão "a confirmar"; o critério 1 do B5 contradizia a matriz D-058.
- Como verificar: o coordenador confere na quebra em tickets (`traycer-ticket-breakdown`); o implementador devolve ao coordenador o critério que não cumpre esta regra.

---

## 12. Observabilidade e erros

**ENG-150 · Logs estruturados.** Edge Functions e tarefas da fila registram em JSON, uma linha por acontecimento, com os campos: `nivel` (`debug`, `info`, `aviso`, `erro`), `mensagem`, `funcao`, `requisicao_id`, `usuario_id`, `fazenda_id`, `evento_id` (quando houver), `origem`, `versao_app`, `aparelho_id`, `duracao_ms`. Nada de `console.log` solto.
- Por quê: D-733; achar o problema de uma fazenda filtrando por campo.
- Como verificar: `no-console` em `supabase/functions/**`, liberado só no `escritorDeLogNoConsole`; (alvo) o mesmo em `apps/central` fora de `plataforma/log.ts`; teste do logger.

**ENG-151 · Log sem dado pessoal e sem segredo.** Logs e rastreio de erros não levam nome, CPF, telefone, e-mail, localização exata, conteúdo de áudio, token ou chave. Usuário e fazenda só pelo id.
- Por quê: LGPD (seção 14) e `AGENTS.md`.
- Como verificar: o logger recebe um tipo que não aceita esses campos; revisão.

**ENG-152 · Rastreio de erros em app e servidor.** Todo erro não tratado do app (inclusive dentro do service worker) e das Edge Functions vai para a ferramenta de rastreio com versão do app, aparelho, rota e fazenda (D-733). A ferramenta é o **Sentry** (decisão do dono), atrás do adaptador de `plataforma/` e de `_compartilhado/` (ENG-015). Erro de regra (`Resultado` com erro) **não** é erro de sistema e não polui o rastreio.
- Por quê: D-733; o consultor diagnostica com o painel (D-802).
- Como verificar: teste do `ErrorBoundary` e do adaptador de rastreio (simulado).

**ENG-153 · Métricas e alertas.** Medir, desde o início: uso por fazenda e por consultor (D-019), duração e falhas das Edge Functions, tamanho da fila de tarefas, sincronizações por aparelho. Alertas para o time: fila parada, integração fora do ar, erro em massa (D-733). As métricas de uso ficam **no nosso próprio banco** e aparecem no painel da diretoria; sem serviço de analytics externo (decisão do dono).
- Por quê: D-019, D-733.
- Como verificar: revisão; cada métrica nova tem dono e limite de alerta escritos no README do pacote.

**ENG-154 · Mensagem de erro em pt-BR com saída.** Todo código de erro do domínio e da API tem, num catálogo único do app (`app/mensagensDeErro.ts`), uma mensagem em pt-BR que diz **o que aconteceu** e **o que fazer** (ex.: "Este lote foi encerrado em 12/11. Escolha outro lote ou reabra este com o gerente."). Nunca mostrar stack, código técnico sozinho ou "Erro desconhecido" sem saída.
- Por quê: o usuário de campo precisa resolver sozinho (D-801, D-802; heurística de Nielsen).
- Como verificar: mapa tipado `Record<CodigoErro, Mensagem>`: código novo sem mensagem não compila; revisão do texto.

**ENG-155 · Erro de rede não é erro do usuário.** Falha de rede no app vira estado offline (a ação fica na fila), não mensagem de erro (ENG-095).
- Por quê: no campo, ficar sem sinal é o normal.
- Como verificar: e2e offline.

**ENG-156 · Resposta padrão das Edge Functions.** Toda resposta tem o formato `{ ok: true, dados }` ou `{ ok: false, erros: [{ codigo, campo?, detalhe? }] }`, com o status HTTP coerente (400, 401, 403, 409 para conflito de versão, 422 para regra, 500 para defeito).
- Por quê: app, API, MCP e IA tratam erro do mesmo jeito.
- Como verificar: esquema Zod da resposta em `@central/contratos`; teste de contrato.

---

## 13. Fluxo design → código

> **Seção suspensa no modo entrega (D-1024, D-1025).** O Paper não trava a tela. A prancheta, se existir, é referência; sem ela, vale o `DESIGN.md` e o padrão das telas existentes. A ENG-162, a ENG-163 e a ENG-168 continuam como boa prática.

**ENG-160 · O Paper é a fonte da verdade visual.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. O protótipo **aprovado pelo dono** no Paper manda na aparência: layout, tamanhos, cores, tipografia, espaçamento, estados e textos. Por decisão do dono, o `DESIGN.md` será **reescrito a partir do Paper** para a marca Máxima (D-400, D-744); até lá, ele não vale para a Central, e depois disso ele **descreve** o Paper, não o substitui. As regras de "só tokens semânticos" do `AGENTS.md` continuam valendo.
- Por quê: D-744; o dono aprova pelo que vê.
- Como verificar: revisão; ENG-164.

**ENG-161 · Só se codifica tela aprovada, e ela cita a prancheta.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. Uma tela só começa a ser codificada quando a prancheta T-xxx estiver aprovada pelo dono no Paper. O arquivo da tela exporta o **metadado** `export const prancheta = 'T-220' as const;` (sem comentário, ENG-199), e o PR leva o link ou o nome da prancheta. A tabela de rotas guarda o metadado de cada tela, e o rastreio de erros (ENG-152) o envia junto com o erro, então ele tem uso de verdade e não vira código morto. O `eslint-plugin-react-refresh` fica com `allowConstantExport: true` para aceitar essa exportação.
- Por quê: ENG-004; rastrear de onde veio cada tela, inclusive num erro em produção.
- Como verificar: (alvo) `scripts/verificar-rastreio.mjs` falha se um arquivo em `funcionalidades/*/telas/` (fora os testes) não exportar `prancheta` com valor `T-\d{3}`; revisão confere a aprovação (do coordenador, ou do dono se a prancheta muda regra de negócio).

**ENG-162 · Tokens saem do Paper para `src/index.css`.** Cores (claro e escuro), tipografia, raios, sombras e espaçamentos são lidos do Paper (`get_tokens`, `get_computed_styles`) e escritos **só** no tema do design system, `packages/ui/src/tema.css` (`@theme inline` e variáveis CSS), exportado como `@central/ui/tema.css` e importado pelo `apps/central/src/index.css` e pelo Storybook (o pacote não importa o app, ADR 0010), com nomes semânticos (`--primary`, `--muted-foreground`, `--status-alerta`...). Componentes e telas usam os tokens (ENG-054). Token novo nasce no Paper primeiro.
- Por quê: `AGENTS.md` §5: trocar o design system é editar um arquivo.
- Como verificar: revisão; ENG-054 impede valor fixo fora do arquivo de tokens.

**ENG-163 · Valores exatos vêm do Paper, nunca de captura de tela.** Para codificar, o agente extrai os valores com as ferramentas do Paper: `get_jsx` (estrutura), `get_computed_styles` (tamanhos, cores, fontes, espaçamentos), `get_tokens` (tokens), `get_fill_image` (imagens). Proibido "medir" ou adivinhar cor a partir de screenshot. Valor do Paper que não bate com nenhum token vira pergunta (ou token novo no Paper), não valor fixo no código.
- Por quê: captura de tela tem compressão, escala e cor alterada.
- Como verificar: revisão (o PR de tela diz quais nós do Paper foram lidos); ENG-054.

**ENG-164 · Diferença entre código e Paper é bug.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. Se a tela codificada difere da prancheta aprovada, é bug, vira ticket de correção no Traycer, e se corrige o código. Se o certo for mudar o desenho, muda-se **primeiro** o Paper, com aprovação do coordenador durante a construção (D-924), e depois o código.
- Por quê: uma fonte só (ENG-002).
- Como verificar: comparação lado a lado no PR (ENG-165, ENG-107).

**ENG-165 · Comparação lado a lado no PR de tela.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. O PR de tela traz, para celular e PC, nos temas claro e escuro, a exportação da prancheta (`export` do Paper) e a captura da tela codificada com os mesmos dados. É a garantia visual do projeto (não há regressão visual automática, ENG-107): o revisor-agente confere primeiro, o dono aprova.
- Por quê: o dono aprova olhando os dois juntos.
- Como verificar: checklist de revisão de tela.

**ENG-166 · Componente cita o nó do Paper.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. Componente de `@central/ui` exporta o **metadado** com o caminho do componente no Paper: `export const noPaper = 'Componentes/Botão/Primário' as const;` (sem comentário, ENG-199). A história do Storybook usa esse valor como `title`, então o catálogo mostra o mesmo caminho do Paper.
- Por quê: achar a origem quando o desenho mudar; o catálogo e o Paper ficam com os mesmos nomes.
- Como verificar: (alvo) `scripts/verificar-rastreio.mjs` falha se um arquivo de componente em `packages/ui/src/componentes/` não exportar `noPaper`; revisão confere que o caminho existe no Paper.

**ENG-167 · Textos da tela vêm do protótipo.** **Suspensa no modo entrega (D-1024, D-1025).** A prancheta do Paper, se existir, é referência; sem ela, a tela segue o `DESIGN.md` e o padrão das telas existentes. Rótulos, vazios e mensagens seguem o texto aprovado no Paper e o glossário. Texto novo que não está no Paper volta para o Paper.
- Por quê: o texto é parte do design aprovado.
- Como verificar: revisão.

**ENG-168 · Ícones e logos originais.** Ícones da biblioteca adotada pelo design system e logos originais da Máxima (arquivos do manual de marca), nunca redesenhados ou aproximados.
- Por quê: identidade da marca (D-400).
- Como verificar: revisão.

---

## 14. Segurança e LGPD

**ENG-170 · Segredos fora do código.** Chaves e tokens ficam nos secrets das Edge Functions e da Vercel. Chave `service_role`/`secret` nunca vai para o front (o build já recusa). Nada de segredo em código, log, issue, PR ou captura de tela.
- Por quê: `AGENTS.md`.
- Como verificar: `scripts/verificar-env.mjs` no build (já existe); `gitleaks` no job `verificacoes-rapidas` (passo do `gitleaks`) do CI, com `.gitleaks.toml` e `.gitleaksignore` só para o histórico anterior ao check.

**ENG-171 · Autenticar e autorizar em toda Edge Function.** Toda function verifica o JWT do usuário (ou o token delegado do agente, D-717), carrega os vínculos e chama `autorizar` antes de qualquer leitura com credencial de servidor ou escrita.
- Por quê: com credencial de servidor, o RLS não protege; a autorização tem de acontecer no código (ADR 0009).
- Como verificar: teste de contrato 401/403 (ENG-103); `_compartilhado/` oferece um único `comAutorizacao(handler)`, e o lint (alvo) proíbe criar cliente de servidor fora dele.

**ENG-172 · OWASP básico.**
- Injeção: só consultas parametrizadas; SQL dinâmico só com `format('%I', '%L')`; nada de concatenar texto do usuário em SQL.
- XSS: proibido `dangerouslySetInnerHTML` e `innerHTML` (exceção com sanitização e motivo escrito).
- Controle de acesso: ENG-028, ENG-071, ENG-171.
- Configuração: cabeçalhos de segurança (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) no `vercel.json`.
- Dependências: ENG-208.
- Links de entrega: token secreto guardado só como hash, com validade e revogação (D-726).
- Por quê: os erros mais comuns em app web.
- Como verificar: (alvo) lint `react/no-danger` e `no-restricted-syntax` para `innerHTML`; revisão das functions; teste dos cabeçalhos no e2e.

**ENG-173 · Saída para fora só para hosts permitidos.** Adaptadores de serviços externos (D-720) chamam só os hosts de uma lista fixa; URL vinda do usuário nunca é buscada pelo servidor sem passar pela lista.
- Por quê: evitar SSRF.
- Como verificar: teste do adaptador; revisão.

**ENG-174 · Dados pessoais mapeados.** O `README` do pacote `contratos` mantém a lista de campos com dado pessoal (nome, CPF/CNPJ, telefone, e-mail, endereço, localização de fotos, voz) e onde ficam. Campo pessoal novo entra na lista no mesmo PR.
- Por quê: exportação e exclusão a pedido do titular (D-212, D-738) e retenção (D-739) dependem de saber onde estão.
- Como verificar: revisão de migration (coluna nova com dado pessoal sem atualizar a lista é devolvida).

**ENG-175 · Coletar só o necessário.** Só se guarda dado pessoal que alguma decisão D-xxx exige. Localização de foto só quando a decisão pede (D-729).
- Por quê: LGPD (minimização).
- Como verificar: revisão.

**ENG-176 · Sem dado real fora da produção.** Dado real de cliente não vai para seed, teste, fixture, protótipo, issue ou PR. A cópia de homologação (D-731) é a única exceção e segue o acesso de produção.
- Por quê: LGPD; `AGENTS.md`.
- Como verificar: ENG-081; revisão.

**ENG-177 · Auditoria completa e imutável.** Toda escrita gera auditoria (ENG-080). A tabela de auditoria não aceita `UPDATE` nem `DELETE` por nenhum papel de aplicação. Ação de agente marca "via agente" e de IA "sugerido por IA" (D-218, D-654).
- Por quê: D-216.
- Como verificar: teste SQL de imutabilidade da auditoria.

**ENG-178 · 2FA obrigatório para a equipe Máxima.** Consultores, gestores e diretoria só acessam dados de clientes com sessão de dois fatores (`aal2`), exigida no RLS e no `autorizar` (D-740).
- Por quê: eles acessam muitos clientes.
- Como verificar: ENG-105.

**ENG-179 · Token delegado revogável.** Agentes (MCP) e IA agem com token OAuth do usuário, com as permissões dele e revogável (D-717). Nenhuma "chave mestra" para agentes.
- Por quê: ADR 0009.
- Como verificar: teste de revogação na function de autenticação de agentes.

**ENG-180 · Exportação, exclusão e retenção.** Os fluxos de exportação (D-212) e exclusão a pedido do titular (D-738) e a política de retenção (D-739) são implementados por funções testadas, com registro de quem pediu e quando. A exclusão a pedido do titular é a **única** exceção ao "sem DELETE" (ENG-073) e passa por função própria, auditada.
- Por quê: LGPD.
- Como verificar: teste da função de exclusão (apaga o dado pessoal, preserva o que a lei manda guardar, registra o pedido).

---

## 15. Desempenho

**ENG-185 · Orçamento de desempenho.** JavaScript inicial ≤ **250 KB comprimido**; tela inicial utilizável em ≤ **3 s** num Android de entrada simulado; pacote offline por fazenda dentro do limite medido nos testes de fazenda grande (D-896) (D-743, D-711).
- Por quê: D-743; Android de entrada (D-230).
- Como verificar: job `build` do CI (`node scripts/verificar-tamanho.mjs`) recusa JS inicial da Central acima de 250 KB comprimido; `verificar:bundle` confere o bundle do app atual no job `build`; (alvo) Lighthouse CI ou Playwright com CPU 4× e rede lenta medindo o tempo até a tela utilizável; (alvo) medição do pacote offline com o seed da fazenda grande.

**ENG-186 · Divisão de código.** Cada rota é carregada sob demanda (`lazy`). Bibliotecas pesadas (planilha, PDF, mapa, gráficos) só por `import()` dinâmico, fora do pacote inicial (já é a regra do `verificar-bundle`).
- Por quê: D-743.
- Como verificar: `verificar:bundle` (chunks proibidos no início).

**ENG-187 · Imagens.** Formatos modernos (AVIF/WebP), `width` e `height` sempre declarados, `loading="lazy"` abaixo da dobra, tamanho certo para a tela. Fotos do campo comprimidas no aparelho (D-729).
- Por quê: banda e memória do Android de entrada.
- Como verificar: revisão; Lighthouse (alvo).

**ENG-188 · Listas grandes virtualizadas.** Lista ou tabela que pode passar de **100 linhas** (lotes, eventos, pastos de uma fazenda de 30 mil cabeças, D-232) é virtualizada ou paginada. A biblioteca de virtualização passa pelos critérios de ENG-205.
- Por quê: renderizar milhares de linhas trava o celular barato.
- Como verificar: e2e de desempenho com o seed da fazenda grande (ENG-081).

**ENG-189 · Cálculo pesado fora da tela.** Cálculo pesado roda no servidor e fica guardado pronto para leitura (D-706). No aparelho, só o necessário offline (instrução de cocho, validações); se demorar mais de 50 ms, vai para um Web Worker.
- Por quê: D-706; não travar a interface.
- Como verificar: revisão; perfil de desempenho anexado ao PR quando houver cálculo no aparelho.

**ENG-190 · Banco local com índices.** Consulta no banco local usa índice; nunca carregar a tabela inteira de eventos para filtrar em memória.
- Por quê: anos de eventos no aparelho (D-712).
- Como verificar: revisão; e2e com a fazenda grande.

**ENG-191 · Otimizar com medição.** `useMemo`, `useCallback` e `memo` só quando uma medição mostra o ganho; o React Compiler, se adotado, faz isso sozinho.
- Por quê: ENG-001.
- Como verificar: revisão.

**ENG-192 · Animações leves.** Só `transform` e `opacity`, durações do `DESIGN.md`, sem animação infinita (exceto carregando) e respeitando `prefers-reduced-motion`.
- Por quê: Android de entrada (inventário §0) e acessibilidade.
- Como verificar: revisão; axe.

---

## 16. Documentação viva

**ENG-195 · ADR para decisão difícil de desfazer.** Escolha de tecnologia, mudança de camada, de modelo de dados ou de padrão de segurança vira ADR em `docs/adr/NNNN-titulo.md` (formato das ADRs 0005 a 0009: contexto, opções, decisão, consequências, explicação para o dono), aprovada pelo dono **antes** do código.
- Por quê: o porquê não se perde.
- Como verificar: revisão; PR que adota biblioteca estrutural sem ADR é devolvido.

**ENG-196 · Glossário no mesmo PR.** Termo de negócio novo ou mudado entra no `GLOSSARY.md` no mesmo PR que o usa, com o código D-xxx de origem.
- Por quê: ENG-003.
- Como verificar: revisão; `verificar-glossario` (alvo).

**ENG-197 · Registro de decisões.** Decisão de produto nova, tomada durante a construção, entra no registro como D-xxx (ou na seção de decisões da spec), antes do merge do PR que a implementa.
- Por quê: o registro é a fonte da verdade do produto.
- Como verificar: revisão.

**ENG-198 · README por pacote e por funcionalidade.** Cada pacote e cada pasta de `funcionalidades/` tem `README.md` com: para que serve, decisões e telas que cobre, o que pode e o que não pode importar, como rodar os testes e métricas/alertas que mantém.
- Por quê: agentes e pessoas se orientam sem ler todo o código.
- Como verificar: (alvo) script do CI falha se a pasta não tiver `README.md`.

**ENG-199 · Código sem comentários.** Nenhum comentário no código novo da Central: TS, TSX, JS, SQL, CSS e configs (inclusive `tsconfig` e JSON). O código se explica por **nomes do glossário**, **funções pequenas** (ENG-227), **tipos** e **testes**. O **porquê** vai para: o **nome do teste** (`describe('D-083 · instrução de cocho', …)`, ENG-005), a **mensagem do commit**, a **descrição do PR**, as **ADRs** e o **registro D-xxx**. Rastreio de tela e componente vai em metadado de código (ENG-161, ENG-166); justificativa de `SECURITY DEFINER` vai em `supabase/SEGURANCA.md` (ENG-078).
  - **Exceções**: só o que a ferramenta exige e que não é comentário humano, listado no script de verificação. Hoje: a diretiva `/// <reference types="…" />` em arquivo `*.d.ts`, quando inevitável. Configuração que a ferramenta aceita fora do código fica fora do código (ex.: ambiente do Vitest no `vitest.config.ts`, nunca `// @vitest-environment`).
  - **Proibido** sempre, mesmo "com motivo": `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, `deno-lint-ignore`, `/* @vite-ignore */`, código comentado, `TODO`/`FIXME` (pendência vira ticket no Traycer). Se uma regra do lint não serve, muda-se a configuração do lint, com justificativa no PR (ENG-123, ENG-124).
- Por quê: decisão do dono (D-900). Comentário envelhece sem ninguém ver e passa a mentir; nome, tipo e teste quebram quando o código muda. O porquê fica nos lugares que o dono e os agentes já leem: testes, commits, PRs, ADRs e o registro de decisões.
- Como verificar: **`scripts/verificar-comentarios.mjs`**, passo bloqueante do CI (job `qualidade`) nos caminhos novos (`packages/`, `apps/central/`, `supabase/functions/`, `supabase/migrations/*_central_*.sql`). Para TS/TSX/JS, o script usa o compilador `typescript` (já no projeto) para montar a árvore do arquivo e coletar os comentários (`getLeadingCommentRanges`/`getTrailingCommentRanges`, inclusive `{/* */}` no JSX), sem confundir `//` dentro de texto ou de URL; para SQL, acusa `--` e `/*` fora de texto (`'…'`, `"…"`, `$$…$$`); para CSS, `/*`; para JSON, exige JSON puro (`JSON.parse` sem erro). Foi preferido a um plugin de ESLint (ex.: `eslint-plugin-no-comments`) porque o ESLint não lê SQL nem CSS, e o script não traz dependência nova (ENG-205). Junto: `linterOptions: { noInlineConfig: true }` no ESLint e `@typescript-eslint/ban-ts-comment` (ENG-123).

**ENG-200 · Documento atualizado junto com o código.** Se o PR muda um comportamento descrito numa spec, ADR, README ou neste manual, o documento muda no mesmo PR.
- Por quê: documentação desatualizada engana mais do que ausente.
- Como verificar: revisão.

---

## 17. Dependências

**ENG-205 · Critérios para adotar uma biblioteca.** Uma dependência nova só entra se cumprir **todos** os critérios, respondidos no PR:
1. **Necessidade**: o que ela resolve não cabe em ~100 linhas nossas, nem numa dependência que já temos.
2. **Manutenção**: versão publicada nos últimos 6 meses, issues respondidas, mais de um mantenedor.
3. **Licença**: MIT, Apache-2.0, BSD ou ISC.
4. **Tamanho**: impacto no pacote inicial medido (D-743); pesada só por `import()` dinâmico.
5. **Ambiente**: roda onde precisa (navegador, Deno para código compartilhado); no `@central/dominio`, nenhuma (ENG-011).
6. **Tipos**: traz tipos TypeScript próprios.
7. **Segurança**: sem vulnerabilidade conhecida aberta.
8. **Documentação lida**: Context7 consultado antes de instalar (`AGENTS.md`).
- Por quê: cada dependência é código que alguém precisa manter e atualizar.
- Como verificar: seção "Por que esta dependência" no PR; revisão do dono para dependência de produção.

**ENG-206 · Versões fixas e lockfile congelado.** Dependências novas entram com versão exata (`pnpm add -E`); o CI instala com `pnpm install --frozen-lockfile`; só pnpm (`AGENTS.md`).
- Por quê: build reprodutível; o mesmo código roda igual hoje e daqui a um mês.
- Como verificar: CI usa `--frozen-lockfile` (já existe); (alvo) script falha se `packages/*/package.json` ou `apps/central/package.json` tiver `^` ou `~`.

**ENG-207 · Atualização periódica.** Atualizações de correção e menores, agrupadas, **toda semana**; maiores, **todo mês**, cada uma num PR próprio com leitura das notas de versão (Context7); correção de segurança, **no mesmo dia**.
- Por quê: atualizar pouco e sempre é mais barato que atualizar muito e raramente.
- Como verificar: (alvo) Renovate ou Dependabot configurado com esses grupos.

**ENG-208 · Auditoria de segurança das dependências.** O CI falha com vulnerabilidade alta ou crítica em dependência de produção.
- Por quê: OWASP (componentes vulneráveis).
- Como verificar: `pnpm auditar:dependencias` no CI, que roda `pnpm audit --prod` e falha em alta ou crítica fora de `scripts/auditoria-excecoes.json` (cada exceção com pacote, advisory e motivo). As dependências das Edge Functions (`supabase/functions/deno.json` e `deno.lock`: zod, `@supabase/supabase-js`, `pdf-lib`) ficam **fora** do `pnpm audit`; o caminho previsto é um passo próprio que leia o `deno.lock` com um scanner de advisory, numa tarefa de CI depois do dia D.

**ENG-209 · Remover o que não se usa.** Dependência sem uso sai no mesmo PR em que deixou de ser usada.
- Por quê: menos superfície de ataque e de atualização.
- Como verificar: (alvo) `knip` no CI.

---

## 18. Pontos para o dono

**Decididos pelo dono em 01/12/2026.** As opções e recomendações desta seção foram substituídas pelas escolhas abaixo; as regras afetadas já estão atualizadas.

| # | Ponto | Decisão | Regras afetadas |
|---|---|---|---|
| 1 | Catálogo de componentes | **Storybook** | ENG-018, ENG-050, ENG-053, ENG-058, ENG-144 |
| 2 | Conferir se a tela ficou igual ao Paper | **Sem regressão visual automática.** A garantia é a comparação lado a lado com o Paper no PR de tela. Playwright segue para e2e e offline | ENG-059, ENG-100, ENG-107, ENG-120, ENG-140, ENG-164, ENG-165 |
| 3 | Tamanho do PR | **Sem limite de linhas**, mesmo com o alerta de que PR grande demora a revisar. Um PR faz uma coisa só, em commits legíveis, e a descrição aponta onde o dono deve focar | ENG-120, ENG-132, ENG-134 |
| 4 | Quem aplica mudanças no banco | **MCP do Supabase só para consultar.** Mudança só por migration versionada e pipeline (D-731); `AGENTS.md` e `CLAUDE.MD` ajustados | ENG-070 |
| 5 | Erros e métricas de uso | **Sentry para erros + métricas de uso no nosso próprio banco** | ENG-152, ENG-153 |
| 6 | Um app ou dois até o dia D | **App novo em `apps/central`** | seção 2.1 |
| 7 | Qual documento manda no visual | **O Paper aprovado manda; o `DESIGN.md` será reescrito a partir dele** | ENG-160 |
| 8 | Como a tela pega os dados | ~~A camada de dados das telas só começa depois da prova de conceito do offline~~ · revisto em 01/12/2026: sem prova separada; a camada começa com o módulo de campo sobre a fila própria (D-893 a D-898) | ENG-051 |
| 9 | Cobertura fora do núcleo | **70% no `apps/central`** (núcleo em 90%, D-734) | ENG-100, ENG-120 |
| 10 | Arquitetura do código | **Camadas, portas e adaptadores, SOLID e DDD tático** no código novo, com caminho direto para leitura e cadastro simples ([ADR 0010](../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md), D-899) | ENG-001, ENG-010, ENG-012, ENG-015, ENG-018, ENG-020, ENG-023, ENG-210 a ENG-233 |
| 11 | Comentários no código | **Nenhum comentário no código**; o porquê vai no teste, no commit, no PR, nas ADRs e no registro (D-900) | ENG-005, ENG-037, ENG-070, ENG-078, ENG-123, ENG-140, ENG-142, ENG-161, ENG-166, ENG-199 |

---

## 19. Índice das regras

| Seção | Regras |
|---|---|
| 1. Princípios | ENG-001 KISS/YAGNI · 002 uma fonte da verdade · 003 glossário no código · 004 design primeiro · 005 decisão rastreável no teste, commit e PR · 006 paridade |
| 2. Arquitetura | 010 pacotes · 011 domínio sem plataforma · 012 direção das dependências · 013 por funcionalidade · 014 API pública · 015 adaptadores · 016 escrita por Edge Function · 017 feature flag · 018 módulo novo · 019 nomes de pasta |
| 2.3 Camadas e portas | 210 quatro camadas · 211 caso de uso por ação · 212 portas pequenas · 213 adaptador só traduz · 214 composição por ambiente · 215 sem framework de DI · 216 relógio e id por porta · 217 camadas completas × caminho direto · 218 interface só com motivo · 219 agregado e invariantes · 220 contextos delimitados |
| 2.4 SOLID | 221 S um motivo para mudar · 222 O variação por acréscimo · 223 L suíte de contrato da porta, dublê tão estrito quanto o banco · 224 I porta do tamanho do uso · 225 D aplicação depende de portas |
| 3. Domínio | 020 entidades · 021 value objects · 022 eventos · 023 funções puras · 024 Resultado · 025 Zod nas bordas · 026 datas · 027 versão da regra · 028 autorização única · 029 documento versionado · 030 nomes em português · 031 número sem base |
| 4. TypeScript | 035 estrito · 036 sem any · 037 asserção só em conversão · 038 tipos gerados · 039 switch exaustivo · 040 imutabilidade · 041 sem enum · 042 nomes · 043 tipos derivados · 044 sem default export |
| 4.1 Código limpo | 226 nomes · 227 funções pequenas · 228 sem números mágicos · 229 sem flag booleana · 230 retorno antecipado · 231 imutabilidade · 232 sem código morto · 233 regra de três |
| 5. React e UI | 050 apresentação × contêiner · 051 estado · 052 formulários · 053 acessibilidade · 054 tokens · 055 sem estilo solto · 056 só se existir no Paper · 057 reaproveitar · 058 catálogo · 059 cinco estados · 060 R$ · 061 drill-down · 062 textos |
| 6. Dados | 070 migrations · 071 RLS · 072 escrita por function · 073 sem DELETE · 074 nomes · 075 índices · 076 tipos gerados no CI · 077 sem FK antiga · 078 SECURITY DEFINER registrado · 079 integridade × regra · 080 auditoria · 081 seeds · 082 nada de produção · 083 colunas explícitas · 084 segundo fator em toda tabela |
| 7. Offline | 090 idempotência · 091 versão da entidade · 092 dia do fato · 093 payload versionado · 094 migração local · 095 nunca perder dado · 096 ordem determinística · 097 armazenamento · 098 sincronização observável |
| 8. Testes | 100 pirâmide · 101 TDD · 102 nomes · 103 contrato · 104 RLS por perfil · 105 2FA · 106 offline e2e · 107 garantia visual pela revisão · 108 dados realistas · 109 determinismo · 110 o que não testar · 111 bug com teste · 112 nunca produção · 113 esperado vem da decisão · 114 paridade da regra repetida · 115 igual ao servidor pelo caminho real |
| 9. CI | 120 o que bloqueia · 121 tempo máximo · 122 main verde · 123 sem pular nem calar verificação · 124 CI revisado |
| 10. Git e PR | 130 branches · 131 commits · 132 uma coisa só, sem limite de linhas · 133 sem misturar · 134 descrição · 135 revisão por agente revisor independente · 136 autorrevisão · 137 autoria · 138 squash · 139 tarefa em ticket do Traycer, citado no PR · 234 revisão parte da decisão |
| 11. DoD | 140 tela · 141 regra de negócio · 142 migration · 143 integração · 144 componente · 145 ticket concluído (só filho grave segura) · 146 critério de aceite verificável |
| 12. Observabilidade | 150 logs · 151 sem dado pessoal · 152 rastreio · 153 métricas · 154 mensagens · 155 rede · 156 resposta padrão |
| 13. Design → código | 160 Paper manda · 161 tela aprovada (metadado `prancheta`; o coordenador aprova, D-1017) · 162 tokens · 163 valores exatos · 164 diferença é bug · 165 lado a lado · 166 componente exporta `noPaper` · 167 textos · 168 ícones e logos |
| 14. Segurança | 170 segredos · 171 autenticar/autorizar · 172 OWASP · 173 hosts permitidos · 174 dados pessoais · 175 minimização · 176 sem dado real · 177 auditoria imutável · 178 2FA · 179 token delegado · 180 exportação e exclusão |
| 15. Desempenho | 185 orçamento · 186 divisão de código · 187 imagens · 188 listas · 189 cálculo pesado · 190 banco local · 191 medir antes · 192 animações |
| 16. Documentação | 195 ADR · 196 glossário · 197 registro · 198 README · 199 código sem comentários · 200 docs junto |
| 17. Dependências | 205 critérios · 206 versões fixas · 207 atualização · 208 auditoria · 209 remover |

**Total: 183 regras** (152 da versão 1 + ENG-210 a ENG-233 + ENG-139 + ENG-113 a ENG-115, ENG-145, ENG-146 e ENG-234).
