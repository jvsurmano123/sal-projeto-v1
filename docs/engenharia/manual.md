# Manual de engenharia · Central Máxima

> Dono: @jvsurmano123 · Versão 1 · 30/11/2026 · Status: **proposta para aprovação do dono**
> Vale para **todo código novo da Central** (pacotes `packages/*`, `apps/central`, `supabase/functions`, migrations do schema `central`), escrito por agentes ou por pessoas. No código legado (o app atual em `src/`) vale a **regra do escoteiro** (D-735): o arquivo que for alterado sai mais limpo do que entrou; o resto é desligado no dia D.
> Base: [`AGENTS.md`](../../AGENTS.md), [`DESIGN.md`](../../DESIGN.md), [`GLOSSARY.md`](../../GLOSSARY.md), [ADR 0005](../adr/0005-central-maxima-reconstrucao-no-monorepo.md) a [ADR 0009](../adr/0009-central-maxima-modelo-de-acesso.md), [registro de decisões](../produto/central-maxima/decisoes-de-produto.md) (seção 27, D-724, D-736, D-800, D-844), [modelo de dados](../specs/0003-modelo-de-dados-central/modelo.md) e [inventário de telas](../produto/central-maxima/inventario-de-telas.md).
> Checklist para colar no PR: [`checklist-revisao.md`](checklist-revisao.md).

---

## Como ler este manual

- Cada regra tem um código **`ENG-xxx`**, para citar em PRs, revisões e commits (ex.: "fere ENG-031").
- Cada regra segue o formato **Regra → Por quê → Como verificar**. "Como verificar" diz **quem pega o erro**: o compilador (`tsc`), o lint, um teste, um passo do CI ou o checklist de revisão.
- Os códigos **nunca são renumerados**. Regra nova recebe o próximo número livre da seção; regra revogada fica riscada com a data e o motivo.
- Quando uma regra depende de uma ferramenta que **ainda não existe** no repositório, ela aparece marcada como **(alvo)**. A tabela da [seção 9](#9-qualidade-contínua-no-ci) mostra o que já existe hoje e o que falta criar. Até a ferramenta existir, a regra vale pelo checklist de revisão.
- Uma regra deste manual **não passa por cima** de uma decisão D-xxx ou de uma ADR. Onde houve atrito, ele está na [seção 18 · Pontos para o dono](#18-pontos-para-o-dono).
- Para mudar uma regra: PR que altera este arquivo, com o motivo, aprovado pelo dono.

### Ordem das fontes da verdade

| Assunto | Fonte da verdade | Depois |
|---|---|---|
| O que o produto faz | Registro de decisões (D-xxx) | Specs, inventário de telas |
| Como a arquitetura funciona | ADRs | Este manual |
| Como as telas ficam (visual) | **Protótipo aprovado no Paper** (D-744) | `DESIGN.md` reescrito a partir dele, tokens em `src/index.css` |
| Nomes das coisas | `GLOSSARY.md` | Código, banco, telas |
| Como o código é escrito | **Este manual** | `AGENTS.md`, configs de lint e CI |

---

## Sumário

1. [Princípios](#1-princípios) · ENG-001 a ENG-006
2. [Arquitetura e pastas do monorepo](#2-arquitetura-e-pastas-do-monorepo) · ENG-010 a ENG-019
3. [Domínio](#3-domínio) · ENG-020 a ENG-031
4. [TypeScript](#4-typescript) · ENG-035 a ENG-044
5. [React e UI](#5-react-e-ui) · ENG-050 a ENG-062
6. [Dados e Supabase](#6-dados-e-supabase) · ENG-070 a ENG-083
7. [Offline](#7-offline) · ENG-090 a ENG-098
8. [Testes](#8-testes) · ENG-100 a ENG-112
9. [Qualidade contínua no CI](#9-qualidade-contínua-no-ci) · ENG-120 a ENG-124
10. [Git e PR](#10-git-e-pr) · ENG-130 a ENG-138
11. [Definição de Pronto](#11-definição-de-pronto-dod) · ENG-140 a ENG-144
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
- Como verificar: revisão. Pergunta obrigatória do revisor: "existe uma decisão ou tela que exige isso hoje?". Abstração com um único uso é devolvida. `knip` **(alvo)** acusa exportações e arquivos sem uso.

**ENG-002 · Uma fonte da verdade.** Cada regra de negócio, cálculo, permissão, token visual, tipo do banco e termo existe em **um lugar só**: regra e cálculo no núcleo (D-704), permissão na função única de autorização (D-714), visual no Paper e em `src/index.css`, tipos do banco gerados (D-731), termos no `GLOSSARY.md`. O resto **importa** ou **gera** a partir dessa fonte; nunca copia.
- Por quê: a mesma regra roda em cinco portas (telas, offline, API, MCP, IA; ADR 0006). Cópia diverge.
- Como verificar: lint de importação (ENG-012) impede regra fora do núcleo; CI compara tipos gerados (ENG-076); revisão recusa constante, cálculo ou cor duplicados. `jscpd` **(alvo)** acusa blocos copiados acima de 30 linhas.

**ENG-003 · Linguagem ubíqua: o glossário vale no código.** Nomes de tipos, funções, variáveis, tabelas, colunas, eventos, rotas e textos de tela usam os termos do `GLOSSARY.md`, em português. Os termos marcados como _Evite_ no glossário não aparecem no código novo. Termo novo entra no glossário **no mesmo PR** que o usa (ENG-196).
- Por quê: o dono, os consultores e os agentes falam a mesma língua; "Distribuição" × "Entrega" (D-403) não pode virar sinônimo no código.
- Como verificar: revisão; script `verificar-glossario` **(alvo)** que lê as palavras _Evite_ do glossário e procura nos identificadores dos arquivos alterados.

**ENG-004 · Design primeiro.** Nenhuma tela ou componente é codificado sem prancheta **aprovada pelo dono no Paper** (D-744). O fluxo completo está na [seção 13](#13-fluxo-design--código).
- Por quê: retrabalho de tela é o mais caro; o dono aprova pelo que vê.
- Como verificar: o PR de tela cita a prancheta T-xxx aprovada (ENG-161); sem ela, o revisor devolve.

**ENG-005 · Decisão rastreável.** Todo comportamento de negócio no código aponta para a decisão que o originou (D-xxx, ADR ou T-xxx) no comentário da função pública, no teste ou no PR. Comportamento sem decisão vira pergunta ao dono antes de virar código.
- Por quê: o produto tem quase mil decisões; sem rastreio, ninguém sabe se uma regra é bug ou intenção.
- Como verificar: revisão; o template de PR pede as decisões cobertas (ENG-134).

**ENG-006 · Paridade obrigatória.** Nada do que está ativo no app atual some na Central (D-844). Toda tela ou fluxo novo confere a tabela de paridade (seção 11 do inventário).
- Por quê: lançamento único (D-500) sem piloto; o que sumir só aparece no dia D.
- Como verificar: checklist de revisão; o PR de tela marca qual linha da tabela de paridade ele cobre.

---

## 2. Arquitetura e pastas do monorepo

### 2.1 Árvore proposta

```text
/
├── apps/
│   └── central/                    # PWA da Central (React + Vite), D-703
│       ├── src/
│       │   ├── app/                # bootstrap, rotas, provedores, cascas S-01 a S-04, flags (D-732)
│       │   ├── funcionalidades/    # UMA pasta por funcionalidade (ver 2.3)
│       │   │   └── <funcionalidade>/
│       │   │       ├── telas/          # contêineres de rota (um arquivo por T-xxx)
│       │   │       ├── componentes/    # apresentação específica desta funcionalidade
│       │   │       ├── dados/          # hooks de leitura e de comando (única porta para servidor/banco local)
│       │   │       ├── formularios/    # esquemas de formulário (derivados de @central/contratos)
│       │   │       ├── index.ts        # API pública da funcionalidade
│       │   │       └── README.md
│       │   ├── plataforma/         # adaptadores: supabase, banco local/sincronização (ADR 0008), rastreio de erros, voz, câmera
│       │   ├── index.css           # tokens do design system (vindos do Paper) — arquivo único de tema
│       │   └── main.tsx
│       └── tests/                  # e2e e regressão visual da Central (Playwright)
├── packages/
│   ├── dominio/                    # @central/dominio — núcleo puro (ADR 0006)
│   │   └── src/
│   │       ├── compartilhado/      # Resultado, ids, relógio, datas do dia da fazenda (D-730)
│   │       ├── autorizacao/        # função única de autorização (D-714)
│   │       ├── rebanho/            # lote, composição, eventos do rebanho, foto atual
│   │       ├── estoque/  nutricao/  pastagem/  documento-versionado/ ...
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
│           └── catalogo/           # histórias de cada componente com todos os estados
├── supabase/
│   ├── functions/                  # Edge Functions (Deno), D-718
│   │   ├── _compartilhado/         # autenticação, resposta padrão, log estruturado, cliente supabase
│   │   └── <comando>/index.ts      # uma função por grupo de comandos (ex.: registrar-eventos)
│   ├── migrations/                 # SQL versionado (legado + schema central)
│   ├── seed/                       # dados de teste sintéticos (ENG-081)
│   └── tests/                      # testes SQL de RLS, triggers e integridade (já existe)
├── src/                            # LEGADO: app atual, em produção até o dia D (ADR 0005)
├── docs/                           # ADRs, produto, specs, engenharia
└── scripts/                        # verificações do CI (bundle, env, glossário...)
```

A Central fica num app separado (`apps/central`) e o legado continua em `src/` até ser desligado. Ver o ponto 6 da [seção 18](#18-pontos-para-o-dono): a escolha entre um app ou dois ainda depende do dono.

### 2.2 Regras

**ENG-010 · Pacotes e responsabilidades.** Cada coisa mora no pacote certo:

| Pacote | Mora aqui | Não mora aqui |
|---|---|---|
| `@central/dominio` | entidades, value objects, eventos e sua aplicação na foto atual, cálculos, validações de regra, autorização, datas do dia da fazenda | React, Supabase, Zod, rede, IndexedDB, Deno, `Date.now()`, textos de tela |
| `@central/contratos` | esquemas Zod de tudo que **entra** pelas bordas (comandos, payloads de evento por versão, API `/v1`), tipos gerados do banco | regra de negócio (só formato) |
| `@central/ui` | componentes visuais genéricos aprovados no Paper e o catálogo deles | dados, chamadas de rede, regra de negócio, termos de uma funcionalidade |
| `apps/central` | telas, composição, estado de tela, adaptadores de plataforma | cálculo ou regra de negócio |
| `supabase/functions` | autenticar, validar a entrada (contratos), autorizar e aplicar (domínio), gravar, auditar, logar | regra de negócio própria (sempre do domínio) |

- Por quê: ADR 0006 exige o núcleo puro e compartilhado; D-705 exige que o servidor revalide com o mesmo núcleo.
- Como verificar: lint de importação (ENG-012) e revisão.

**ENG-011 · Domínio não importa nada de plataforma.** `packages/dominio` não tem dependências de produção (`"dependencies": {}` no `package.json`) e não importa `react`, `@supabase/*`, `dexie`, `zod`, `node:*`, `Deno`, `window`, `document`, `localStorage`, `fetch` nem `indexedDB`.
- Por quê: o núcleo roda no celular offline, no Deno e nos testes (ADR 0006); qualquer dependência de plataforma quebra uma dessas portas.
- Como verificar: (alvo) regra `no-restricted-imports` + `no-restricted-globals` no ESLint com escopo `packages/dominio/**`; passo do CI que falha se `packages/dominio/package.json` tiver `dependencies`; `deno check` do domínio no job das Edge Functions.

**ENG-012 · Direção das dependências.** As setas só vão para baixo:

```text
apps/central ──► @central/ui
     │  └──────► @central/contratos ──► @central/dominio
     └─────────────────────────────────► @central/dominio
supabase/functions ──► @central/contratos, @central/dominio
```

Proibido: `dominio` importar qualquer pacote; `ui` importar `dominio`, `contratos` ou Supabase; qualquer pacote importar `apps/*` ou `supabase/functions/*`; código da Central importar o legado `src/` (e vice-versa); funcionalidade importar arquivo interno de outra funcionalidade (só pelo `index.ts` dela).
- Por quê: camadas limpas deixam trocar a plataforma (ex.: motor offline da ADR 0008) sem tocar no núcleo; impedem a Central de herdar o legado (ADR 0005).
- Como verificar: (alvo) `dependency-cruiser` ou `eslint-plugin-boundaries` com estas regras, bloqueante no CI.

**ENG-013 · Organização por funcionalidade.** Dentro do app, o código é agrupado por **funcionalidade de negócio** (ex.: `nutricao-pan`, `campo-distribuicao`, `carteira`), não por tipo técnico (`hooks/`, `services/` globais). Pastas globais só para o que é de fato transversal (`app/`, `plataforma/`).
- Por quê: uma mudança de negócio mexe numa pasta só; o PR fica pequeno e fácil de revisar.
- Como verificar: revisão; pasta nova em `apps/central/src/` fora de `app/`, `funcionalidades/` e `plataforma/` é recusada.

**ENG-014 · API pública explícita.** Cada pacote e cada funcionalidade expõe o que é público em `index.ts`. Quem está fora importa só de `@central/dominio`, `@central/ui` ou de `funcionalidades/<nome>`; nunca de um caminho interno.
- Por quê: dá para reorganizar por dentro sem quebrar quem usa.
- Como verificar: (alvo) `no-restricted-imports` com padrão `@central/*/src/**` e `funcionalidades/*/!(index)`.

**ENG-015 · Plataforma atrás de adaptador.** Supabase, banco local, rastreio de erros, voz, câmera, mapas e todo serviço externo (D-720) ficam em `plataforma/` (app) ou `_compartilhado/` (functions), atrás de uma interface pequena. Telas e componentes não importam `@supabase/supabase-js` nem `dexie`.
- Por quê: o motor offline ainda vai ser escolhido (ADR 0008); serviços externos precisam ser trocáveis (D-720). No legado, 34 arquivos importam o Supabase direto (ADR 0006), e isso não se repete.
- Como verificar: (alvo) `no-restricted-imports` de `@supabase/*` e `dexie` fora de `apps/central/src/plataforma/**`.

**ENG-016 · Escrita só por Edge Function.** O app **lê** pelo Supabase (com RLS) ou pelo banco local, e **escreve** só chamando uma Edge Function (D-705, D-825). Nada de `insert`, `update`, `upsert`, `delete` ou `rpc` de escrita a partir do app.
- Por quê: o servidor revalida tudo com o núcleo e audita (D-216).
- Como verificar: RLS nega escrita direta e há teste disso (ENG-072); (alvo) lint proíbe `.insert(`, `.update(`, `.upsert(`, `.delete(` em `apps/central/**`.

**ENG-017 · Feature flag por bloco.** Código novo entra na `main` desligado, atrás da flag do seu bloco (D-732). Flags são lidas num lugar só (`app/flags.ts`) e removidas depois do dia D.
- Por quê: não há branch longa; o app atual segue em produção.
- Como verificar: revisão; tela nova sem flag é devolvida.

**ENG-018 · Como criar um módulo novo.** Uma funcionalidade nova segue este roteiro, nesta ordem:
1. Confirmar as decisões D-xxx e as pranchetas T-xxx aprovadas no Paper (ENG-004).
2. Termos novos no `GLOSSARY.md` (ENG-196).
3. Domínio: tipos, eventos e regras em `packages/dominio/src/<area>/`, **com testes primeiro** (ENG-101).
4. Contratos: esquemas Zod dos comandos e payloads em `packages/contratos`.
5. Banco: migration do schema `central` com RLS e testes de RLS (seção 6).
6. Edge Function do comando, usando contratos + domínio (ENG-016).
7. App: `funcionalidades/<nome>/` com `README.md`, `index.ts`, `dados/`, `componentes/`, `telas/`.
8. Catálogo, e2e e regressão visual (seção 8).
- Cada passo pode (e deve) ser um PR separado (ENG-132).
- Como verificar: checklist de revisão + Definição de Pronto (seção 11).

**ENG-019 · Um nome de pasta, um idioma.** Pastas e arquivos novos em português, `kebab-case` para pastas (ver nomes de arquivos em ENG-042).
- Por quê: consistência com o glossário e o modelo de dados (D-824).
- Como verificar: revisão.

---

## 3. Domínio

**ENG-020 · Entidades com identidade.** Entidade (lote, pasto, cocho, documento...) tem `id` uuid v7 gerado no cliente (modelo §1, D-824) e é comparada pelo `id`. Gerar ids só pela função `novoId()` do domínio, que recebe o gerador injetado.
- Por quê: o celular cria registros offline sem colidir, e o id ordenável ajuda a ordenar eventos.
- Como verificar: (alvo) lint proíbe `crypto.randomUUID` e bibliotecas de uuid fora de `dominio/compartilhado/ids.ts`; teste do gerador.

**ENG-021 · Value objects para unidades e dinheiro.** Peso (kg), cabeças, área (ha), consumo (g/cab/dia), dinheiro (R$) e dia da fazenda são **tipos marcados** (branded types) criados por uma função construtora que valida e devolve `Resultado` (ENG-024). Somar kg com cabeças não compila.
- Por quê: unidades erradas geram número errado, e número errado atinge a carteira inteira (D-500). O modelo fixa as unidades (modelo §1).
- Como verificar: `tsc`; testes das construtoras (limites, negativo, zero, casas decimais).

**ENG-022 · Eventos como união discriminada.** Cada tipo de evento (modelo §7.3) é um membro de uma união discriminada por `tipo`, com `payloadVersao`. Para cada tipo existem, no domínio: `validar`, `aplicar(foto, evento) → Resultado<foto>` e, quando aplicável, a regra de correção/anulação (D-709). Evento é **imutável**: o domínio nunca altera um evento existente (ADR 0007).
- Por quê: o livro de eventos é a base do histórico, do recálculo e do conflito.
- Como verificar: `switch` exaustivo (ENG-039) obriga a tratar todo tipo novo; teste de propriedade "reconstruir a foto atual do zero dá o mesmo resultado que aplicar em sequência"; tipos `Readonly`.

**ENG-023 · Funções puras.** Regra e cálculo são funções puras: mesma entrada, mesma saída, sem efeito colateral. Hora atual, fuso, gerador de id e aleatoriedade chegam **por parâmetro** (ex.: `relogio: Relogio`), nunca de `Date.now()`, `new Date()` sem argumento ou `Math.random()`.
- Por quê: cálculo reproduzível com as versões usadas (D-722) e teste sem truques de tempo.
- Como verificar: (alvo) `no-restricted-syntax`/`no-restricted-globals` em `packages/dominio/**` para `Date.now`, `new Date()` sem argumento e `Math.random`.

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

## 4. TypeScript

**ENG-035 · Estrito total.** O `tsconfig` base dos pacotes novos liga, além de `strict`: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `useUnknownInCatchVariables`, `verbatimModuleSyntax`.
- Por quê: D-734 exige TypeScript estrito; os erros de índice e opcional são os mais comuns em cálculo.
- Como verificar: `pnpm exec tsc -b` bloqueante no CI (já existe); (alvo) `tsconfig.base.json` dos pacotes com essas opções.

**ENG-036 · Sem `any`.** Proibido `any` explícito ou implícito. Para dado desconhecido use `unknown` e valide (ENG-025).
- Por quê: D-734.
- Como verificar: (alvo) `@typescript-eslint/no-explicit-any: error` e `@typescript-eslint/no-unsafe-*` (preset `strict-type-checked`) nos caminhos novos, bloqueante.

**ENG-037 · Sem `as` sem justificativa.** Asserção de tipo (`as`, `!`, `<T>`) só com comentário na mesma linha dizendo por que é seguro. `as const` e `satisfies` são livres.
- Por quê: `as` mente para o compilador; a maior parte dos bugs de dado externo nasce aí.
- Como verificar: (alvo) `@typescript-eslint/consistent-type-assertions` (`assertionStyle: 'never'`) e `no-non-null-assertion`; exceção só com `// eslint-disable-next-line ... -- motivo` e a regra `eslint-comments/require-description` ligada.

**ENG-038 · Tipos do banco são gerados.** Os tipos das tabelas do schema `central` vêm de `supabase gen types` para `packages/contratos/src/banco.gerado.ts`. Ninguém escreve à mão o formato de uma linha do banco (D-731).
- Por quê: tipo escrito à mão diverge da migration.
- Como verificar: ENG-076 (CI regenera e compara).

**ENG-039 · `switch` exaustivo.** Todo `switch` (ou mapa) sobre união discriminada trata todos os casos e termina com `default: return naoDeveriaAcontecer(x)` (`x: never`).
- Por quê: tipo de evento, situação ou erro novo obriga a revisar todos os lugares.
- Como verificar: (alvo) `@typescript-eslint/switch-exhaustiveness-check: error`; `tsc`.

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
| Tela (contêiner de rota) | `Tela` + nome, cita T-xxx | `TelaPan.tsx` (T-220) |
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
- Como verificar: (alvo) `import/no-default-export` com exceções declaradas.

---

## 5. React e UI

**ENG-050 · Apresentação × contêiner.** Componente de **apresentação** (`@central/ui` e `funcionalidades/*/componentes/`) recebe dados por props e avisa por eventos (`onSalvar`); não busca dado, não chama Supabase nem banco local, não conhece permissão. **Contêiner** (`telas/`) busca dados pelos hooks de `dados/`, chama `autorizar` e decide qual estado mostrar.
- Por quê: o componente de apresentação aparece no catálogo e na regressão visual sem montar o mundo inteiro.
- Como verificar: lint de importação (ENG-012/ENG-015) proíbe `dados/` e `plataforma/` dentro de `componentes/`; todo componente de apresentação tem entrada no catálogo (ENG-058).

**ENG-051 · Três tipos de estado, três lugares.**

| Estado | Onde fica | Exemplo |
|---|---|---|
| Do servidor ou do banco local | hooks de `dados/` sobre a camada de leitura escolhida com o motor offline (ADR 0008) | lotes da fazenda, PAN publicado |
| Da tela | `useState`/`useReducer` no contêiner; filtros, aba e período **na URL** (`searchParams`) | aba aberta, ordenação da tabela |
| Offline e pendências | banco local + fila de sincronização em `plataforma/` | eventos não enviados |
| Global | só sessão, tema, fazenda ativa e flags, por `Context` | usuário logado |

Nenhuma biblioteca de estado global nova sem ADR.
- Por quê: estado duplicado entre servidor e tela é a fonte mais comum de tela mostrando dado velho; filtros na URL deixam o link compartilhável.
- Como verificar: revisão; ENG-205 para qualquer biblioteca nova.

**ENG-052 · Formulário com react-hook-form + Zod.** Todo formulário usa `react-hook-form` com `zodResolver` e o esquema de `@central/contratos` (o mesmo que a Edge Function usa). Validação no **blur**, erro abaixo do campo (DESIGN.md §12), resumo de erros no topo quando houver mais de um. Formulário de campo tem botão de voz (D-655).
- Por quê: a validação do celular e a do servidor são a mesma (D-705).
- Como verificar: teste do formulário (envio válido, erro por campo); revisão.

**ENG-053 · Acessibilidade WCAG 2.1 AA.** Contraste AA nos dois temas, alvo de toque ≥ 44 × 44 px, foco visível só por teclado (`:focus-visible`), rótulo visível em todo campo, erro ligado por `aria-describedby`, `<button>` para ação e `<a>` para navegação, ícone sozinho com `aria-label`, `prefers-reduced-motion` respeitado, hierarquia de títulos sem pular níveis (D-745, DESIGN.md §9).
- Por quê: D-745; uso no sol do campo e com luva.
- Como verificar: (alvo) `eslint-plugin-jsx-a11y` (preset `strict`) bloqueante; (alvo) `@axe-core/playwright` no catálogo e nos e2e, **zero violações** sérias/críticas; teclado no checklist de revisão.

**ENG-054 · Só tokens semânticos.** Cores, raios, fontes, sombras e espaçamentos vêm dos tokens de `src/index.css` por classes semânticas (`bg-primary`, `text-muted-foreground`, `border-border`, `rounded-none`, `font-display`), como manda o `AGENTS.md`. Proibido: hex, `rgb()`, `bg-[#...]`, cores não semânticas do Tailwind (`text-green-500`), raio arbitrário fora das exceções do `AGENTS.md`.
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

**ENG-058 · Catálogo de componentes com todos os estados.** Todo componente de `@central/ui` (e todo componente de domínio reutilizado, inventário §7) tem página no catálogo com: padrão, hover, foco, desabilitado, carregando, erro, vazio, texto longo, **tema claro e escuro**, **celular e PC**. A ferramenta do catálogo é o ponto 1 da [seção 18](#18-pontos-para-o-dono).
- Por quê: o catálogo é o que a regressão visual e a acessibilidade automática testam.
- Como verificar: (alvo) script do CI falha se um componente exportado de `@central/ui` não tem entrada no catálogo.

**ENG-059 · Toda tela desenha os cinco estados.** Carregando (skeleton), vazio (com a ação que resolve), offline (o que funciona e o que não), erro (com saída) e sem permissão (inventário §0). Mais o status de sincronização visível nas telas de campo (D-733).
- Por quê: são os estados que o usuário de campo mais vê.
- Como verificar: teste de componente da tela para cada estado; os cinco estados entram na regressão visual.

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

**ENG-070 · Migrations versionadas, pequenas e revisáveis.** Toda mudança de banco é um arquivo em `supabase/migrations/AAAAMMDDHHMMSS_descricao_em_portugues.sql`, criado com `supabase migration new`. Uma migration trata **um assunto**, tem comentário no topo dizendo o porquê (D-xxx) e é **só para frente**: migration já aplicada nunca é editada; corrigir é escrever outra. Aplicação em homologação e produção só por pipeline, nunca à mão (D-731).
- Por quê: D-731; revisão possível pelo dono e por agente.
- Como verificar: (alvo) passo do CI que falha se um arquivo de migration já presente na `main` foi alterado; job `banco` aplica todas as migrations numa réplica limpa (já existe). O uso do MCP do Supabase está no ponto 4 da [seção 18](#18-pontos-para-o-dono).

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

**ENG-078 · `SECURITY DEFINER` é exceção.** Função `SECURITY DEFINER` no `central` só com justificativa escrita no comentário da função, `SET search_path = ''` e nomes qualificados por schema.
- Por quê: o advisor já aponta 31 no schema antigo (ADR 0009); cada uma é um furo potencial no RLS.
- Como verificar: (alvo) teste SQL lista as funções `SECURITY DEFINER` do `central` e compara com uma lista aprovada; advisors sem alerta.

**ENG-079 · Integridade no banco, regra no domínio.** O banco garante chaves, `NOT NULL`, `CHECK` de formato e unicidade; regra de negócio pesada fica no domínio (ADR 0006, item 5). Trigger só para auditoria, bloqueio de DELETE e campos técnicos.
- Por quê: regra no SQL não roda offline.
- Como verificar: revisão da migration.

**ENG-080 · Auditoria em toda escrita.** Toda criação, edição, inativação e anulação grava autor, origem (`app_campo`, `central`, `api`, `agente`, `ia_sugerido`...), data e antes/depois (D-216, D-218, modelo §7.1).
- Por quê: D-216.
- Como verificar: teste de cada Edge Function confere a linha de auditoria; teste SQL confere que as tabelas de cadastro têm o trigger de auditoria.

**ENG-081 · Seeds de teste realistas e anônimos.** `supabase/seed/` tem: (a) uma fazenda típica (2 a 10 mil cabeças, D-018) para desenvolvimento e e2e; (b) um gerador da fazenda grande (30 mil cabeças, 300 pastos, anos de eventos, D-232) para desempenho. Dados **sintéticos e determinísticos** (semente fixa), nomes fictícios, nenhum dado real de cliente.
- Por quê: testes e protótipos com dado realista (inventário §10), sem expor dado pessoal (ENG-176).
- Como verificar: revisão; (alvo) `gitleaks` + regra que procura CPF/telefone válidos nos seeds.

**ENG-082 · Nada de produção no desenvolvimento.** Desenvolvimento usa projeto Supabase de **teste** ou branch do Supabase; ensaios de migração rodam em branch, nunca na produção (ADR 0005, `AGENTS.md`).
- Por quê: proteger as 15 fazendas em uso.
- Como verificar: o build recusa chave de servidor no front (já existe, `scripts/verificar-env.mjs`); revisão.

**ENG-083 · Consultas com colunas explícitas.** Leitura pelo Supabase lista as colunas (`select('id, nome, ...')`), nunca `select('*')`, e pagina listas que podem crescer.
- Por quê: desempenho no Android de entrada (D-743) e não vazar coluna nova sem querer.
- Como verificar: (alvo) lint procura `select('*')` e `select()` sem argumento em `apps/central/**`.

---

## 7. Offline

As regras abaixo valem **para qualquer motor** de sincronização; o motor sai da prova de conceito (ADR 0008).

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
| Visual + a11y | catálogo e telas | Playwright | todas as pranchetas codificadas |
| Ponta a ponta | fluxos principais, offline | Playwright (Android de entrada emulado) | fluxos de campo da v1 |

- Por quê: muito teste barato embaixo, poucos e2e caros em cima.
- Como verificar: CI (seção 9); (alvo) limites de cobertura **por pacote** no Vitest (`@central/dominio` ≥ 90%; `apps/central` ≥ 70% de linhas de código novo).

**ENG-101 · TDD no domínio.** Regra e cálculo de domínio nascem do teste: primeiro o teste que falha, escrito a partir da decisão D-xxx ou da fórmula (seções 8 a 15 do registro; D-721), depois o código. Cada cálculo tem casos normais, casos-limite (zero, vazio, máximo, sem pesagem) e o caso de erro.
- Por quê: D-721 põe os testes como garantia de que os números estão certos; não há casos de ouro da Máxima.
- Como verificar: revisão (o PR de regra traz o teste e cita a decisão no nome do `describe`, ex.: `describe('D-083 · instrução de cocho', ...)`); cobertura do domínio.

**ENG-102 · Teste descreve comportamento em português.** Nome de teste diz o comportamento esperado em português (`'recusa distribuição em lote encerrado'`), testa pela API pública e não pela implementação.
- Por quê: o dono lê os testes de regra (D-736).
- Como verificar: revisão.

**ENG-103 · Teste de contrato da API.** Cada Edge Function tem testes de: entrada válida, entrada inválida (resposta 400 com códigos de erro), sem autenticação (401), sem permissão (403), idempotência (ENG-090) e o formato exato da resposta. A API `/v1` também tem o documento OpenAPI conferido contra os esquemas (D-742).
- Por quê: celular, API, MCP e IA dependem do mesmo contrato.
- Como verificar: (alvo) job do CI que roda os testes das functions.

**ENG-104 · Testes de RLS perfil a perfil.** Para cada tabela do `central` e cada perfil (usuário da fazenda, dono do cliente, consultor responsável e secundário, gestor da região, diretoria, diretoria técnica, sem vínculo, anônimo), um teste confere o que pode ler e que **não** consegue escrever direto. Há teste que compara a matriz do `autorizar` do domínio com o RLS no escopo de fazendas (ADR 0009).
- Por quê: D-734, ADR 0009 item 7.
- Como verificar: job `banco` do CI (já existe para o legado; estender ao `central`).

**ENG-105 · 2FA testado.** Teste de RLS confere que a equipe Máxima sem segundo fator (sessão `aal1`) não lê dado de cliente (D-740).
- Por quê: D-740.
- Como verificar: job `banco`.

**ENG-106 · Testes offline ponta a ponta.** Fluxos de campo da v1 rodam no Playwright com perfil de Android de entrada (tela 360 × 800, CPU 4× mais lenta, rede lenta) e incluem: lançar sem rede, fechar e reabrir o app, sincronizar; conflito entre dois aparelhos no mesmo lote; sete dias offline com centenas de eventos (D-734, critérios da prova de conceito D-711).
- Por quê: D-734.
- Como verificar: (alvo) job `e2e` no CI. Hoje o e2e do PWA existe (`pnpm test:e2e:pwa`) mas não roda no CI.

**ENG-107 · Regressão visual contra o protótipo.** Cada componente do catálogo e cada tela codificada tem captura de referência nos dois temas, em celular (360 × 800) e PC (1440 × 900), com dados do seed. A **primeira** referência de cada tela só é aceita depois de comparada, lado a lado, com a exportação da prancheta do Paper (ENG-165). Depois disso, qualquer diferença acima da tolerância bloqueia o PR até ser aprovada como intencional. Ferramenta: ponto 2 da [seção 18](#18-pontos-para-o-dono).
- Por quê: diferença entre código e Paper é bug (ENG-164).
- Como verificar: (alvo) job visual no CI, rodando em imagem Docker fixa (fontes e renderização iguais).

**ENG-108 · Dados de teste realistas e anônimos.** Testes e e2e usam os seeds (ENG-081) ou fábricas do domínio (`criarLoteDeTeste({...})`) com valores plausíveis (cabeças, kg, g/cab/dia reais), nunca "lorem ipsum", `foo` ou dado real de cliente.
- Por quê: valor plausível pega erro de unidade e de escala.
- Como verificar: revisão; ENG-176.

**ENG-109 · Teste determinístico.** Sem `sleep`/espera fixa, sem depender da hora real, da ordem de execução ou da rede externa. Relógio e ids injetados (ENG-023); e2e espera por estado visível, não por tempo.
- Por quê: teste instável faz o time ignorar o vermelho.
- Como verificar: (alvo) lint proíbe `waitForTimeout` e `setTimeout` em testes; teste que falha de forma intermitente vira issue com prioridade alta e é colocado em quarentena no mesmo dia.

**ENG-110 · O que não testar.** Não se escreve teste para: internals do shadcn/Radix ou de bibliotecas; tipos (o `tsc` cobre); getters e mapeamentos triviais; snapshot do DOM inteiro (proibido, quebra por qualquer coisa); detalhes de implementação (nome de função privada, número de renderizações).
- Por quê: teste que não pega bug custa revisão e manutenção.
- Como verificar: revisão.

**ENG-111 · Bug corrigido vem com teste.** Toda correção de bug traz o teste que falhava antes da correção.
- Por quê: o mesmo bug não volta (o offline teve 22 `fix(outbox)`, ADR 0008).
- Como verificar: revisão; commit `fix` sem teste é devolvido, salvo justificativa.

**ENG-112 · Teste nunca fala com produção.** Testes usam valores fictícios de ambiente (como já faz o `vitest.config.ts`), réplica local do banco ou branch do Supabase.
- Por quê: `AGENTS.md`; proteger as fazendas em uso.
- Como verificar: CI usa só valores fictícios (já existe); revisão.

---

## 9. Qualidade contínua no CI

**ENG-120 · O que bloqueia o PR.** O PR só entra na `main` com tudo verde:

| Verificação | Hoje | Alvo para o código da Central |
|---|---|---|
| Tipos (`tsc -b`) | ✅ bloqueia | + `tsconfig` estrito dos pacotes (ENG-035) e `deno check` das functions |
| Lint | ⚠️ roda, **não bloqueia** (235 erros no legado) | **bloqueia** nos caminhos novos (`packages/`, `apps/central/`, `supabase/functions/`) com as regras deste manual; o legado segue informativo (D-735) |
| Testes unitários e de componente | ✅ bloqueia | + testes dos pacotes novos |
| Cobertura | ✅ piso global 62/54/64/64 | + `@central/dominio` ≥ 90% (D-734) e `apps/central` ≥ 70% |
| Banco: migrations numa réplica limpa + testes SQL | ✅ bloqueia (job `banco`) | + RLS do `central` perfil a perfil, tipos gerados (ENG-076), migration antiga alterada (ENG-070) |
| Contrato das Edge Functions | ❌ não existe | bloqueia (ENG-103) |
| Build | ✅ bloqueia | — |
| Orçamento de desempenho | ⚠️ `verificar:bundle` existe (limite 500 KB), **fora do CI** | bloqueia: JS inicial ≤ 250 KB comprimido e abertura ≤ 3 s no Android de entrada simulado (D-743) |
| Acessibilidade automática | ❌ não existe | bloqueia: `jsx-a11y` + axe sem violação séria (ENG-053) |
| Regressão visual | ❌ não existe | bloqueia (ENG-107) |
| E2E offline | ❌ fora do CI | bloqueia nos fluxos de campo (ENG-106) |
| Segredos (`gitleaks`) e auditoria de dependências | ❌ não existe | bloqueia (ENG-170, ENG-208) |
| Commits e tamanho do PR | ❌ não existe | bloqueia (ENG-131, ENG-132) |

- Por quê: D-734, D-743; o dono revisa regra de negócio e tela, não formatação (D-800).
- Como verificar: proteção da branch `main` no GitHub exige os jobs acima como obrigatórios. Cada linha "alvo" vira uma tarefa de CI antes da primeira tela da Central.

**ENG-121 · Tempo máximo do CI.** O PR recebe a resposta completa em **até 15 minutos**. Os jobs correm em paralelo; job que passar de 10 minutos é dividido ou otimizado (cache do pnpm, do Playwright e da imagem do banco; testes em shards).
- Por quê: com agentes abrindo muitos PRs pequenos, CI lento vira fila.
- Como verificar: `timeout-minutes` de cada job (hoje 20 e 15); revisão mensal do tempo médio nos Actions.

**ENG-122 · Vermelho na `main` para tudo.** Se a `main` quebrar, a prioridade é consertar ou reverter, antes de qualquer outro PR.
- Por quê: a `main` vai para produção (o app atual) e para homologação (Central atrás de flag).
- Como verificar: proteção de branch; revisão.

**ENG-123 · Sem pular verificação.** Proibido `--no-verify`, `continue-on-error` em passo bloqueante, `test.skip`/`it.only` commitados e `eslint-disable` sem motivo.
- Por quê: verificação pulada é bug adiado.
- Como verificar: (alvo) lint `no-only-tests`, `eslint-comments/require-description`; revisão do `ci.yml`.

**ENG-124 · O CI é código revisado.** Mudança em `.github/workflows/`, `eslint.config.js`, `tsconfig*`, `vitest.config.ts` ou nos limites de cobertura e desempenho exige aprovação do dono, e limite só **sobe** (nunca desce sem decisão registrada).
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

**ENG-132 · PR pequeno.** Um PR faz **uma coisa**. Limite sugerido: **até 400 linhas alteradas**, sem contar `pnpm-lock.yaml`, `banco.gerado.ts`, capturas da regressão visual e seeds gerados. Acima disso, o PR é dividido (domínio → contratos → banco → function → tela) ou justifica no corpo por que não dá. O limite exato é o ponto 3 da [seção 18](#18-pontos-para-o-dono).
- Por quê: o dono é o gargalo de revisão (D-800).
- Como verificar: (alvo) ação do CI que conta as linhas e marca o PR acima do limite.

**ENG-133 · Um PR não mistura tipos.** Refatoração, formatação, atualização de dependência e funcionalidade vão em PRs separados.
- Por quê: revisão de regra de negócio não pode ficar escondida atrás de 300 linhas de formatação.
- Como verificar: revisão.

**ENG-134 · Descrição padrão do PR.** Todo PR usa o modelo:

```markdown
## O que muda
<uma ou duas frases, linguagem simples>

## Por quê
Decisões: D-xxx, ADR xxxx · Telas: T-xxx (prancheta aprovada no Paper: <link>)

## Como verifiquei
- [ ] testes (quais) · [ ] e2e/visual · [ ] rodei o app (captura de tela em celular e PC)

## Riscos e o que fica para depois
<ou "nenhum">

## Checklist
<colar docs/engenharia/checklist-revisao.md>
```
- Por quê: o revisor (agente ou dono) sabe o que procurar.
- Como verificar: (alvo) `.github/pull_request_template.md` com este modelo; revisão recusa PR sem as decisões citadas.

**ENG-135 · Revisão por agente e depois humana.** Todo PR passa primeiro pela revisão de um agente com este manual e o checklist (D-736, D-800). O agente aponta as regras ENG feridas. Depois, o dono revisa: **obrigatoriamente** os PRs de regra de negócio (domínio, cálculo, permissão) e de tela (D-736). PRs só técnicos (CI, dependência, refatoração sem mudança de comportamento) podem entrar com a revisão do agente e o CI verde.
- Por quê: D-736, D-800.
- Como verificar: proteção de branch exige uma aprovação; (alvo) rótulo `regra-de-negocio`/`tela` exige aprovação do dono via `CODEOWNERS` em `packages/dominio/` e `apps/central/src/funcionalidades/*/telas/`.

**ENG-136 · Autor revisa o próprio PR antes.** Antes de pedir revisão, o autor (agente ou pessoa) lê o diff inteiro, roda o checklist e confere que o CI está verde.
- Por quê: poupa o tempo do dono.
- Como verificar: checklist marcado no PR.

**ENG-137 · Autoria configurada.** Commits saem com o autor configurado no repositório; commits de agente levam a linha `Co-Authored-By` do agente. Sem commit em nome de outra pessoa.
- Por quê: rastreabilidade de quem fez o quê.
- Como verificar: revisão do histórico.

**ENG-138 · Merge por squash com título convencional.** O PR entra na `main` por squash (ou merge, se for o padrão adotado pelo dono), com o título no formato de ENG-131. Branch apagada depois do merge.
- Por quê: um commit por mudança na `main`, fácil de reverter.
- Como verificar: configuração do repositório.

---

## 11. Definição de Pronto (DoD)

Um trabalho só está **pronto** quando cumpre a lista do seu tipo **e** o CI está verde.

**ENG-140 · Tela.**
- [ ] Prancheta T-xxx aprovada no Paper, citada no PR e no arquivo da tela (ENG-161).
- [ ] Celular e PC, tema claro e escuro, iguais ao Paper (ENG-164), com valores extraídos do Paper (ENG-163).
- [ ] Os cinco estados (ENG-059) e o status de sincronização nas telas de campo.
- [ ] Só tokens semânticos; nenhum estilo solto (ENG-054, ENG-055).
- [ ] Acessível: teclado, leitor de tela, alvos ≥ 44 px, axe sem violação (ENG-053).
- [ ] Linha da tabela de paridade coberta (ENG-006).
- [ ] Atrás da flag do bloco (ENG-017).
- [ ] Testes de componente dos estados + regressão visual + e2e do fluxo principal.
- [ ] Dentro do orçamento de desempenho (ENG-185).
- [ ] Capturas de celular e PC no PR; aprovação do dono.

**ENG-141 · Regra de negócio.**
- [ ] Decisão D-xxx citada; dúvidas viraram pergunta ao dono antes do código.
- [ ] Testes escritos primeiro (ENG-101), casos normais, limite e erro; cobertura do domínio ≥ 90%.
- [ ] Função pura, `Resultado` para erros de regra, sem dependência de plataforma (ENG-011, ENG-023, ENG-024).
- [ ] `VERSAO_REGRA` atualizada se a saída mudou (ENG-027).
- [ ] Termos do glossário; glossário atualizado se nasceu termo novo.
- [ ] Aprovação do dono (D-736).

**ENG-142 · Migration.**
- [ ] Um assunto, comentário com o porquê, só para frente (ENG-070).
- [ ] RLS ligado, leitura por vínculo, escrita direta negada, DELETE bloqueado (ENG-071 a ENG-073).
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
- [ ] Página no catálogo com todos os estados (ENG-058), regressão visual e axe.
- [ ] Sem regra de negócio e sem dado (ENG-050).

---

## 12. Observabilidade e erros

**ENG-150 · Logs estruturados.** Edge Functions e tarefas da fila registram em JSON, uma linha por acontecimento, com os campos: `nivel` (`debug`, `info`, `aviso`, `erro`), `mensagem`, `funcao`, `requisicao_id`, `usuario_id`, `fazenda_id`, `evento_id` (quando houver), `origem`, `versao_app`, `aparelho_id`, `duracao_ms`. Nada de `console.log` solto.
- Por quê: D-733; achar o problema de uma fazenda filtrando por campo.
- Como verificar: (alvo) lint proíbe `console.*` fora de `_compartilhado/log.ts` e `plataforma/log.ts`; teste do logger.

**ENG-151 · Log sem dado pessoal e sem segredo.** Logs e rastreio de erros não levam nome, CPF, telefone, e-mail, localização exata, conteúdo de áudio, token ou chave. Usuário e fazenda só pelo id.
- Por quê: LGPD (seção 14) e `AGENTS.md`.
- Como verificar: o logger recebe um tipo que não aceita esses campos; revisão.

**ENG-152 · Rastreio de erros em app e servidor.** Todo erro não tratado do app (inclusive dentro do service worker) e das Edge Functions vai para a ferramenta de rastreio com versão do app, aparelho, rota e fazenda (D-733). Erro de regra (`Resultado` com erro) **não** é erro de sistema e não polui o rastreio. A ferramenta é o ponto 5 da [seção 18](#18-pontos-para-o-dono).
- Por quê: D-733; o consultor diagnostica com o painel (D-802).
- Como verificar: teste do `ErrorBoundary` e do adaptador de rastreio (simulado).

**ENG-153 · Métricas e alertas.** Medir, desde o início: uso por fazenda e por consultor (D-019), duração e falhas das Edge Functions, tamanho da fila de tarefas, sincronizações por aparelho. Alertas para o time: fila parada, integração fora do ar, erro em massa (D-733).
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

**ENG-160 · O Paper é a fonte da verdade visual.** O protótipo **aprovado pelo dono** no Paper manda na aparência: layout, tamanhos, cores, tipografia, espaçamento, estados e textos. Enquanto o `DESIGN.md` não for reescrito para a marca Máxima (D-400, D-744), ele não vale para a Central; depois de reescrito, ele **descreve** o Paper, não o substitui. O conflito com o `AGENTS.md` atual está no ponto 7 da [seção 18](#18-pontos-para-o-dono).
- Por quê: D-744; o dono aprova pelo que vê.
- Como verificar: revisão; ENG-164.

**ENG-161 · Só se codifica tela aprovada, e ela cita a prancheta.** Uma tela só começa a ser codificada quando a prancheta T-xxx estiver aprovada pelo dono no Paper. O arquivo da tela começa com o comentário `/** T-220 · PAN · Paper: <nome da prancheta> */`, e o PR leva o link ou o nome da prancheta.
- Por quê: ENG-004; rastrear de onde veio cada tela.
- Como verificar: (alvo) script do CI que falha se um arquivo em `funcionalidades/*/telas/` não tiver o comentário `T-\d{3}`; revisão confere a aprovação.

**ENG-162 · Tokens saem do Paper para `src/index.css`.** Cores (claro e escuro), tipografia, raios, sombras e espaçamentos são lidos do Paper (`get_tokens`, `get_computed_styles`) e escritos **só** em `src/index.css` do app (`@theme inline` e variáveis CSS), com nomes semânticos (`--primary`, `--muted-foreground`, `--status-alerta`...). Componentes e telas usam os tokens (ENG-054). Token novo nasce no Paper primeiro.
- Por quê: `AGENTS.md` §5: trocar o design system é editar um arquivo.
- Como verificar: revisão; ENG-054 impede valor fixo fora do arquivo de tokens.

**ENG-163 · Valores exatos vêm do Paper, nunca de captura de tela.** Para codificar, o agente extrai os valores com as ferramentas do Paper: `get_jsx` (estrutura), `get_computed_styles` (tamanhos, cores, fontes, espaçamentos), `get_tokens` (tokens), `get_fill_image` (imagens). Proibido "medir" ou adivinhar cor a partir de screenshot. Valor do Paper que não bate com nenhum token vira pergunta (ou token novo no Paper), não valor fixo no código.
- Por quê: captura de tela tem compressão, escala e cor alterada.
- Como verificar: revisão (o PR de tela diz quais nós do Paper foram lidos); ENG-054.

**ENG-164 · Diferença entre código e Paper é bug.** Se a tela codificada difere da prancheta aprovada, é bug, com o rótulo `bug:design`, e se corrige o código. Se o certo for mudar o desenho, muda-se **primeiro** o Paper, com aprovação do dono, e depois o código.
- Por quê: uma fonte só (ENG-002).
- Como verificar: comparação lado a lado no PR (ENG-165); regressão visual (ENG-107).

**ENG-165 · Comparação lado a lado no PR de tela.** O PR de tela traz, para celular e PC, a exportação da prancheta (`export` do Paper) e a captura da tela codificada com os mesmos dados. Essa captura, depois de aprovada, vira a referência da regressão visual.
- Por quê: o dono aprova olhando os dois juntos.
- Como verificar: checklist de revisão de tela.

**ENG-166 · Componente cita o nó do Paper.** Componente de `@central/ui` tem, no comentário do arquivo, o nome do componente no Paper (ex.: `/** Paper: Componentes / Botão / Primário */`).
- Por quê: achar a origem quando o desenho mudar.
- Como verificar: revisão.

**ENG-167 · Textos da tela vêm do protótipo.** Rótulos, vazios e mensagens seguem o texto aprovado no Paper e o glossário. Texto novo que não está no Paper volta para o Paper.
- Por quê: o texto é parte do design aprovado.
- Como verificar: revisão.

**ENG-168 · Ícones e logos originais.** Ícones da biblioteca adotada pelo design system e logos originais da Máxima (arquivos do manual de marca), nunca redesenhados ou aproximados.
- Por quê: identidade da marca (D-400).
- Como verificar: revisão.

---

## 14. Segurança e LGPD

**ENG-170 · Segredos fora do código.** Chaves e tokens ficam nos secrets das Edge Functions e da Vercel. Chave `service_role`/`secret` nunca vai para o front (o build já recusa). Nada de segredo em código, log, issue, PR ou captura de tela.
- Por quê: `AGENTS.md`.
- Como verificar: `scripts/verificar-env.mjs` no build (já existe); (alvo) `gitleaks` no CI.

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

**ENG-185 · Orçamento de desempenho.** JavaScript inicial ≤ **250 KB comprimido**; tela inicial utilizável em ≤ **3 s** num Android de entrada simulado; pacote offline por fazenda dentro do limite da prova de conceito (D-743, D-711).
- Por quê: D-743; Android de entrada (D-230).
- Como verificar: (alvo) `verificar:bundle` no CI com limite de 250 KB para a Central (hoje 500 KB para o legado, fora do CI); (alvo) Lighthouse CI ou Playwright com CPU 4× e rede lenta medindo o tempo até a tela utilizável; (alvo) medição do pacote offline com o seed da fazenda grande.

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

**ENG-199 · Comentário explica o porquê.** Comentário diz **por que** o código é assim (decisão, armadilha, limite da plataforma), não **o que** ele faz. Função pública do domínio tem JSDoc curto com a decisão D-xxx. Código comentado (morto) não entra.
- Por quê: o "o quê" o código já diz; o "porquê" se perde.
- Como verificar: revisão; (alvo) `eslint-plugin-jsdoc` exige JSDoc nas exportações do domínio.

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
- Como verificar: (alvo) `pnpm audit --prod --audit-level=high` no CI.

**ENG-209 · Remover o que não se usa.** Dependência sem uso sai no mesmo PR em que deixou de ser usada.
- Por quê: menos superfície de ataque e de atualização.
- Como verificar: (alvo) `knip` no CI.

---

## 18. Pontos para o dono

Estas são as escolhas que **dependem de você**. Para cada uma: a situação, as opções e a minha recomendação. Enquanto não houver resposta, vale a recomendação marcada com ⭐, e o manual será atualizado com a sua escolha.

### 1. Onde ver todos os componentes, um por um
**Situação:** o sistema vai ter dezenas de peças repetidas (botão, campo, tabela, cartão de indicador, semáforo...). Precisamos de uma "vitrine" onde cada peça aparece sozinha, em todas as situações (normal, desabilitada, com erro, no escuro, no celular). É nela que os testes automáticos tiram as fotos para comparar.
**Opções:**
- ⭐ **A. Storybook**: a vitrine mais usada no mercado, com extensões prontas para testar acessibilidade e tirar fotos. Pesa um pouco no tempo do CI.
- **B. Ladle**: parecida, mais leve e mais rápida, com menos extensões.
- **C. Uma página escondida dentro do próprio app**: sem ferramenta nova, mas tudo (organização, testes) feito por nós.

### 2. Como conferir automaticamente se a tela ficou igual ao desenho
**Situação:** a regra é "a tela do código tem de ficar igual à do Paper". Para garantir isso sempre, o computador tira uma foto de cada tela e compara com a foto aprovada; se mudar sem querer, o PR é barrado.
**Opções:**
- ⭐ **A. Playwright (grátis, já instalado)**: as fotos ficam no próprio repositório. A primeira foto de cada tela é aprovada por você comparando com o Paper lado a lado; depois disso, a comparação é automática.
- **B. Chromatic ou Argos (serviço pago)**: guardam as fotos fora do repositório e mostram a diferença numa página bonita para aprovar com um clique. Custo mensal (entra no teto de D-804).
- **C. Comparar direto com a imagem exportada do Paper, pixel a pixel**: parece o ideal, mas fontes e textos renderizam um pouco diferente no navegador, e haveria muitos alarmes falsos. Não recomendo como bloqueio, só como apoio visual no PR.

### 3. Tamanho máximo de um PR
**Situação:** você revisa tudo (D-800). PR grande demora e esconde erro. Exemplo: um PR de 1.500 linhas misturando cálculo do PAN, banco e tela leva horas para ler; três PRs de 400 linhas se leem em minutos cada.
**Opções:**
- ⭐ **A. Até 400 linhas**: acima disso, o CI marca o PR e o autor divide ou explica por quê.
- **B. Até 250 linhas**: revisão ainda mais rápida, mas muitos PRs pequenos.
- **C. Sem limite automático**, só a orientação.

### 4. Quem aplica as mudanças no banco
**Situação:** o `AGENTS.md` diz "use sempre o MCP do Supabase para fazer migrações", mas a decisão D-731 diz "toda migration é versionada e aplicada por pipeline, **nunca à mão**". Se um agente aplicar uma mudança direto pelo MCP, ela pode não ficar registrada no repositório, e a produção fica diferente do código.
**Opções:**
- ⭐ **A. MCP para olhar, pipeline para mudar**: o agente usa o MCP para entender o banco, ver os avisos de segurança e testar numa **cópia** (branch do Supabase); a mudança de verdade vira arquivo no repositório e é aplicada em homologação e produção só pelo pipeline. Exige ajustar a frase do `AGENTS.md`.
- **B. Manter o MCP como está**, inclusive para aplicar em produção (contraria D-731).

### 5. Ferramenta para avisar quando dá erro e medir o uso
**Situação:** D-733 pede que todo erro do app e do servidor seja registrado (com aparelho e versão), e D-019 pede medir o uso (fazendas lançando, consultores usando). Precisamos de uma ferramenta para isso.
**Opções:**
- ⭐ **A. Sentry para erros** (plano gratuito cobre o começo; padrão do mercado) **+ métricas de uso guardadas no nosso próprio banco**, mostradas no painel da diretoria. Sem mais um serviço pago.
- **B. Sentry + PostHog** (uso e funis prontos, mais um serviço e mais um custo).
- **C. Tudo no nosso banco e nos logs do Supabase**: zero custo, mas o rastreio de erros do celular fica bem mais pobre.

### 6. Um app só ou dois apps até o dia D
**Situação:** o app atual continua em produção até a virada (ADR 0005), e a Central entra na `main` atrás de chaves liga/desliga (D-732). Dá para construir a Central **dentro** do app atual ou como um **app novo** ao lado.
**Opções:**
- ⭐ **A. App novo (`apps/central`)**: começa limpo, com as regras deste manual desde a primeira linha, sem misturar com o código antigo nem com o offline antigo. No dia D, o endereço passa a abrir a Central.
- **B. Dentro do app atual**: um endereço só desde já, mas o código novo convive com 235 erros de lint e com o offline antigo, e a separação depende de disciplina.

### 7. Qual documento manda no visual hoje
**Situação:** o `AGENTS.md` diz que o `DESIGN.md` é "a fonte da verdade", mas o `DESIGN.md` atual é de outra marca (Datashake), e D-400/D-744 mandam reescrevê-lo para a Máxima. Você também combinou que os protótipos no Paper mandam. As tabelas de cores do `AGENTS.md` usam a paleta antiga.
**Opções:**
- ⭐ **A. Paper manda; o `DESIGN.md` é reescrito a partir dele** na 1ª sessão de design, e a frase do `AGENTS.md` passa a dizer isso. As regras de "só tokens semânticos" do `AGENTS.md` continuam valendo igual.
- **B. `DESIGN.md` manda**, e o Paper tem de seguir o que estiver escrito nele.

### 8. Como a tela pega os dados (depende do teste do offline)
**Situação:** a forma de ler dados na tela (uma biblioteca de cache como o TanStack Query, ou ler direto do banco local do celular) depende do motor de sincronização que a prova de conceito vai escolher (ADR 0008). Escolher antes pode gerar retrabalho.
**Opções:**
- ⭐ **A. Esperar o resultado da prova de conceito** e registrar a escolha numa ADR; até lá, as telas usam só os hooks da pasta `dados/` (ENG-051), que escondem essa escolha.
- **B. Adotar o TanStack Query já**, sabendo que pode mudar.

### 9. Cobertura mínima de testes fora do núcleo
**Situação:** D-734 fixa ≥ 90% para o núcleo de regras. Para as telas, não há número decidido. Exigir demais gera testes inúteis; exigir de menos deixa tela sem teste.
**Opções:**
- ⭐ **A. 70% no app da Central**, além dos estados obrigatórios de cada tela e dos testes visuais.
- **B. 80%**.
- **C. Sem número**, só os estados obrigatórios e os testes visuais.

---

## 19. Índice das regras

| Seção | Regras |
|---|---|
| 1. Princípios | ENG-001 KISS/YAGNI · 002 uma fonte da verdade · 003 glossário no código · 004 design primeiro · 005 decisão rastreável · 006 paridade |
| 2. Arquitetura | 010 pacotes · 011 domínio sem plataforma · 012 direção das dependências · 013 por funcionalidade · 014 API pública · 015 adaptadores · 016 escrita por Edge Function · 017 feature flag · 018 módulo novo · 019 nomes de pasta |
| 3. Domínio | 020 entidades · 021 value objects · 022 eventos · 023 funções puras · 024 Resultado · 025 Zod nas bordas · 026 datas · 027 versão da regra · 028 autorização única · 029 documento versionado · 030 nomes em português · 031 número sem base |
| 4. TypeScript | 035 estrito · 036 sem any · 037 sem as · 038 tipos gerados · 039 switch exaustivo · 040 imutabilidade · 041 sem enum · 042 nomes · 043 tipos derivados · 044 sem default export |
| 5. React e UI | 050 apresentação × contêiner · 051 estado · 052 formulários · 053 acessibilidade · 054 tokens · 055 sem estilo solto · 056 só se existir no Paper · 057 reaproveitar · 058 catálogo · 059 cinco estados · 060 R$ · 061 drill-down · 062 textos |
| 6. Dados | 070 migrations · 071 RLS · 072 escrita por function · 073 sem DELETE · 074 nomes · 075 índices · 076 tipos gerados no CI · 077 sem FK antiga · 078 SECURITY DEFINER · 079 integridade × regra · 080 auditoria · 081 seeds · 082 nada de produção · 083 colunas explícitas |
| 7. Offline | 090 idempotência · 091 versão da entidade · 092 dia do fato · 093 payload versionado · 094 migração local · 095 nunca perder dado · 096 ordem determinística · 097 armazenamento · 098 sincronização observável |
| 8. Testes | 100 pirâmide · 101 TDD · 102 nomes · 103 contrato · 104 RLS por perfil · 105 2FA · 106 offline e2e · 107 regressão visual · 108 dados realistas · 109 determinismo · 110 o que não testar · 111 bug com teste · 112 nunca produção |
| 9. CI | 120 o que bloqueia · 121 tempo máximo · 122 main verde · 123 sem pular · 124 CI revisado |
| 10. Git e PR | 130 branches · 131 commits · 132 PR pequeno · 133 sem misturar · 134 descrição · 135 revisão agente + dono · 136 autorrevisão · 137 autoria · 138 squash |
| 11. DoD | 140 tela · 141 regra de negócio · 142 migration · 143 integração · 144 componente |
| 12. Observabilidade | 150 logs · 151 sem dado pessoal · 152 rastreio · 153 métricas · 154 mensagens · 155 rede · 156 resposta padrão |
| 13. Design → código | 160 Paper manda · 161 tela aprovada · 162 tokens · 163 valores exatos · 164 diferença é bug · 165 lado a lado · 166 componente cita nó · 167 textos · 168 ícones e logos |
| 14. Segurança | 170 segredos · 171 autenticar/autorizar · 172 OWASP · 173 hosts permitidos · 174 dados pessoais · 175 minimização · 176 sem dado real · 177 auditoria imutável · 178 2FA · 179 token delegado · 180 exportação e exclusão |
| 15. Desempenho | 185 orçamento · 186 divisão de código · 187 imagens · 188 listas · 189 cálculo pesado · 190 banco local · 191 medir antes · 192 animações |
| 16. Documentação | 195 ADR · 196 glossário · 197 registro · 198 README · 199 comentários · 200 docs junto |
| 17. Dependências | 205 critérios · 206 versões fixas · 207 atualização · 208 auditoria · 209 remover |

**Total: 152 regras.**
