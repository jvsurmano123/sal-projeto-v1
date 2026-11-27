# Documentação do projeto — Máxima Agronegócios

> Esta pasta (`docs/projeto/`) é a documentação **completa e navegável** do sistema: uma porta de
> entrada para quem chega novo no time (dev ou produto/negócio) e precisa entender o produto, o
> código e as decisões.
>
> Base factual: o relatório bruto `docs/projeto/_analise-leitor.md` (produzido por leitura direta do
> repositório) e a leitura dos arquivos citados. Nada aqui foi inventado; cada afirmação relevante
> aponta o arquivo de origem para você conferir.

---

## O que é o projeto

O **Máxima Agronegócios** (nome interno de pacote: `sal-distribuic-a-o`) é um **PWA de operação e
gestão de fazenda de pecuária de corte**. Ele cuida do dia a dia do gado no campo — distribuição de
sal/suplemento no cocho, pastos e retiros, lotes e rebanho (nascimento, morte, transferência entre
pastos com aprovação), fabricação e estoque de suplemento, confinamento, reposição e relatórios.

A característica que molda todo o produto é o **uso no campo, sem sinal**: o peão conecta uma vez na
sede e trabalha dias offline. Por isso o app é **offline-first** — lê de um "pacote de campo" gravado
no aparelho e escreve por uma fila de saída (**outbox**) que sincroniza quando a rede volta.

## Para quem

- **Público de negócio**: fazendas de pecuária de corte e a controladoria/gestão que as opera, com
  seis papéis (admin, controller, capataz, vaqueiro, suplementador e leitor).
- **Público técnico**: o time que mantém o app (React 19 + Vite + Tailwind 4 + Supabase + Dexie) e as
  migrations de banco (`supabase/migrations/`).

## Problema que resolve

Evitar que o trabalho do campo dependa de sinal de celular e evitar planilha/papel. O app registra a
operação **na hora**, no aparelho, e garante que nada se perca nem duplique quando a sincronização
acontecer — com idempotência no banco e efeito otimista na tela.

## Mapa da documentação

| # | Documento | Para quê serve |
|---|---|---|
| — | [README.md](./README.md) | Este índice: o que é o projeto e por onde começar. |
| 01 | [01-visao-geral.md](./01-visao-geral.md) | Domínio de negócio, público, papéis e principais fluxos de uso. |
| 02 | [02-stack-e-estrutura.md](./02-stack-e-estrutura.md) | Stack, dependências principais e estrutura de pastas. |
| 03 | [03-arquitetura.md](./03-arquitetura.md) | Arquitetura, fluxo de dados, estado, offline/outbox/sincronização, PWA e autenticação. |
| 04 | [04-funcionalidades.md](./04-funcionalidades.md) | Módulo a módulo: objetivo, rota, funcionamento e arquivos principais. |
| 05 | [05-modelo-de-dados.md](./05-modelo-de-dados.md) | Tabelas, relações, RLS, RPCs e edge functions. |
| 06 | [06-regras-de-negocio.md](./06-regras-de-negocio.md) | Regras e cálculos do domínio (rebanho, suplementação, plano tático...). |
| 07 | [07-design-system.md](./07-design-system.md) | Design system e regras de estilização (fonte de verdade: `DESIGN.md`). |
| 08 | [08-desenvolvimento.md](./08-desenvolvimento.md) | Rodar localmente, scripts, testes, CI, deploy e ambientes. |
| 09 | [09-glossario.md](./09-glossario.md) | Termos do domínio e termos técnicos do projeto. |
| 10 | [10-pontos-de-atencao.md](./10-pontos-de-atencao.md) | Dívidas técnicas, riscos e inconsistências conhecidas. |

> O arquivo `_analise-leitor.md` é o **relatório-fonte** desta documentação e é mantido **intacto**.
> Se algo aqui parecer divergir do código, o relatório e o código são a referência — e vale abrir um
> item em [10-pontos-de-atencao.md](./10-pontos-de-atencao.md).

## Fontes de verdade do repositório

Além desta pasta, estes arquivos mandam no projeto e são citados ao longo da documentação:

- `DESIGN.md` — design system (tokens, tipografia, acessibilidade). Ver `07-design-system.md`.
- `CLAUDE.MD` (symlink `AGENTS.md`) — regras de ambiente e de estilização (proíbe hex/radius hardcoded).
- `GLOSSARY.md` — vocabulário do domínio. Ver `09-glossario.md`.
- `docs/arquitetura.md` — mapa técnico do "Sal" (tabelas, RPCs, blast radius da issue #48).
- `docs/outbox/README.md` — manual da fila de escrita offline.
- `docs/deploy-ambientes.md` — variáveis, Vercel e ambientes.
- `supabase/migrations/README.md` — avisos sobre o histórico de migrations.
