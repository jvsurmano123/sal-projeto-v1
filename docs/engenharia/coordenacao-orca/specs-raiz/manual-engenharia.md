# Manual de engenharia da Central Máxima

Escreva tudo em **português do Brasil**.

## Objetivo
O dono quer que a Central Máxima seja um software **profissional, bonito, funcional e fácil de manter e evoluir**, com as melhores regras e metodologias aplicadas de forma explícita. Escreva o **manual de engenharia** do produto: o conjunto de regras que **todo agente e todo desenvolvedor segue**, verificável no CI e na revisão. Ele vale para o código novo da Central (o legado segue a regra do escoteiro, D-735).

## Leia antes
- `AGENTS.md`, `DESIGN.md`, `GLOSSARY.md`
- `docs/adr/0005` a `0009` (monorepo, núcleo de domínio, livro de eventos, offline, acesso)
- `docs/produto/central-maxima/decisoes-de-produto.md`: seção 27 (AR1 a AR20: qualidade, CI, ambientes, observabilidade, segurança, desempenho, design system), D-724, D-736, D-800, D-844
- `docs/specs/0003-modelo-de-dados-central/modelo.md`
- `package.json`, `tsconfig*.json`, `eslint.config.js`, `vitest.config.ts`, `.github/workflows/ci.yml` (o que já existe)

Não contradiga decisões já tomadas: aponte para elas pelo código D-xxx/ADR. Se uma regra que você recomenda conflitar com uma decisão, registre na seção "Pontos para o dono".

## Entregáveis
### 1. `docs/engenharia/manual.md`
Cada regra no formato **Regra → Por quê (curto) → Como verificar** (lint, teste, CI ou checklist de revisão). Use códigos `ENG-xxx` para citar em PRs. Cobertura mínima:

1. **Princípios**: simplicidade (KISS/YAGNI), uma fonte da verdade, linguagem ubíqua (o glossário vale no código), "design primeiro" (seção 13).
2. **Arquitetura e pastas do monorepo**: pacotes (domínio, app, servidor/Edge Functions, design system/UI, contratos), regras de dependência entre camadas (domínio não importa nada de plataforma), organização por funcionalidade, onde cada coisa mora, como criar um módulo novo. Proponha a árvore de pastas.
3. **Domínio**: entidades, value objects, eventos (ADR 0007), funções puras, erros de domínio tipados (Result/Either em vez de exceção para regra de negócio), validação com Zod nas bordas, nomes em português do domínio.
4. **TypeScript**: strict total, sem `any`, sem `as` sem justificativa, tipos gerados do banco, `exhaustive switch`, imutabilidade, convenções de nomes de arquivos, funções e componentes.
5. **React e UI**: componentes de apresentação × de contêiner, estado (servidor × local × offline), formulários (react-hook-form + Zod), acessibilidade (WCAG AA, D-745), tokens semânticos apenas (AGENTS.md), sem estilo solto, componente só entra se existir no Paper, catálogo de componentes com estados.
6. **Dados e Supabase**: migrations versionadas e revisáveis, RLS sempre, escrita só por Edge Functions (D-825), sem DELETE (D-826), nomes do schema `central`, índices, tipos gerados, seeds de teste.
7. **Offline**: regras de eventos (idempotência, versão de entidade, data do fato no dia da fazenda), migração do banco local, nunca perder dado.
8. **Testes**: pirâmide (núcleo com cobertura ≥ 90%, D-734), TDD no domínio, testes de contrato da API, testes de RLS por perfil, testes offline ponta a ponta, **regressão visual** das telas contra o protótipo, dados de teste realistas e anônimos, o que não testar.
9. **Qualidade contínua no CI**: o que bloqueia o PR (tipos, lint, testes, cobertura, orçamento de desempenho D-743, acessibilidade automática, regressão visual, migrations), tempo máximo do CI.
10. **Git e PR**: branches, Conventional Commits em pt-BR, PR pequeno (limite sugerido de linhas), descrição padrão, checklist de revisão, revisão por agente + humano (D-736), autoria configurada.
11. **Definição de Pronto** (DoD) por tipo de trabalho: tela, regra de negócio, migration, integração.
12. **Observabilidade e erros**: logs estruturados, rastreio de erros, métricas, mensagens de erro para o usuário em pt-BR com saída (o que fazer).
13. **Fluxo design → código**: o protótipo no Paper é a fonte da verdade visual; os tokens saem do Paper para `src/index.css`; cada componente e tela cita a prancheta (T-xxx); só se codifica tela aprovada no Paper; diferença entre código e Paper é bug; como extrair valores exatos (get_jsx/get_computed_styles, nunca de screenshot).
14. **Segurança e LGPD**: segredos, OWASP básico, dados pessoais, auditoria (D-216), 2FA (D-740).
15. **Desempenho**: orçamento (D-743), divisão de código, imagens, listas grandes (virtualização), Android de entrada.
16. **Documentação viva**: ADR, glossário, registro de decisões, README por pacote, comentários (por que, não o quê).
17. **Dependências**: critérios para adotar uma biblioteca, versões fixas, Context7 antes de instalar (AGENTS.md), atualização periódica.
18. **Pontos para o dono**: recomendações que dependem de decisão (ex.: ferramenta de catálogo de componentes, ferramenta de regressão visual, limite de tamanho de PR). Escreva em **linguagem simples**, sem jargão, com a situação concreta e as opções.

### 2. `docs/engenharia/checklist-revisao.md`
Checklist curto, copiável num PR, derivado do manual.

### 3. `AGENTS.md`
Acrescente no topo um bloco curto: "Antes de codar, leia `docs/engenharia/manual.md`; o protótipo no Paper é a fonte da verdade visual". **Não altere** o resto do arquivo.

## Restrições
- Não altere código, configurações, CI nem migrations. Só os documentos acima.
- Seja concreto e verificável. Nada de regra genérica sem "como verificar".
- Faça commit (Conventional Commits em pt-BR; a autoria já está configurada no repositório) e **push desta branch**. Não abra PR: o coordenador abre.

## Evidência no `worker_done`
Arquivos criados ou alterados, número de regras ENG, o resumo dos "Pontos para o dono" e o hash do commit.
