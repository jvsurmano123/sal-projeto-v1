# Backlog e tarefas · Central Máxima

> Dono: @jvsurmano123 · Versão 1.0 · 01/12/2026 · Regra do manual: [ENG-139](manual.md#10-git-e-pr)
> Onde ficam as tarefas: **GitHub Issues** do repositório, organizadas em **marcos**, **épicos** e **tarefas**. O quadro do GitHub Projects é montado em cima das mesmas issues.

---

## 1. Como o trabalho é organizado

```text
Marco (milestone)            ex.: "Bloco 2 · Campo"
 └── Épico (issue, rótulo `épico`)        ex.: "Épico · Campo: distribuição no cocho"
      └── Tarefa (issue, rótulo `tarefa`) ex.: "[Campo · Distribuição] Rota do dia (T-512)"
           └── um PR, com `Closes #N`
```

| Nível | O que é | Fecha quando |
|---|---|---|
| **Marco** | Um bloco de construção com aceite próprio (D-503, D-805). Sem data de vencimento: a data sai do plano (D-502) | Todos os épicos fechados e o aceite da diretoria técnica e do dono (D-508, D-509) |
| **Épico** | Uma funcionalidade grande, com as decisões e as telas do inventário. **Não vira PR** | Todas as tarefas fechadas e o critério de "épico pronto" cumprido |
| **Tarefa** | Uma coisa só, numa camada só (ENG-132, ADR 0010). **Vira um PR** | O PR com `Closes #N` entra na `main` |

### Marcos, na ordem de construção

| # | Marco | O que entra |
|---|---|---|
| 0 | **Núcleo · 15 dias** (D-910) | O consultor no PC: lotação (carga × suporte), planejamento forrageiro e PAN, com os dados importados do app atual. Cronograma na seção 8 |
| 1 | Fase 0 · Fundação e esqueleto | Monorepo, CI bloqueante, ambientes, design system mínimo e o esqueleto ponta a ponta (lançar distribuição offline e ver no PC) |
| 2 | Bloco 1 · Acesso e cadastro | Entrar, convite, perfis e permissões, cascas e estrutura da fazenda: o campo depende disso |
| 3 | Bloco 2 · Campo | O app de campo inteiro, que valida o offline (D-895) |
| 4 | Bloco 3 · Consultor | Rotina, carteira, página do cliente, visitas, implantação, documento versionado e entregas |
| 5 | Bloco 4 · Painel do dono e fechamento | Fazenda dono/gerente, aprovações, projeção de rebanho, PAN e fechamento de consumo |
| 6 | Bloco 5 · Pastagem, planos, gestão e IA | Pastagem e mapa, demais planos, estoque no escritório, gestão, padrões Máxima, IA, documentos e API |
| 7 | Migração e dia D | Migração das 15 fazendas (spec 0004), treinamento, central de ajuda e virada |

O PAN e a projeção de rebanho ficam no Bloco 4, junto do fechamento, porque o fechamento mede o real contra o PAN (D-086 a D-091) e o PAN só é publicado com a projeção (D-319). Até lá, o campo lê o PAN vigente dos dados de teste.

## 2. Planejamento em ondas

- Só os marcos escolhidos pelo dono têm tarefas detalhadas. Hoje: **Núcleo · 15 dias** (D-910, prioridade), **Fase 0** e **Bloco 2 · Campo** (o campo inteiro, que valida o offline, D-895).
- O núcleo usa só a parte da Fase 0 de que precisa; o resto da Fase 0 leva o rótulo `fora-do-caminho-critico` (seção 8.4) e espera agente livre.
- O **Bloco 1** entra no próximo detalhamento. As tarefas do campo usam os usuários e a estrutura dos dados de teste, então não esperam por ele; mas o aceite do Bloco 2 (D-509) só acontece com o acesso real pronto.
- Os outros épicos da v1 já existem, com o escopo (telas T-xxx e decisões D-xxx) e a nota "tarefas detalhadas quando chegar a vez".
- **Quem detalha o próximo bloco:** o coordenador (agente) quando o bloco anterior estiver com o último épico em andamento, lendo o inventário, o registro de decisões, o manual e a ADR 0010. O dono confere a lista de tarefas antes de elas entrarem como `pronto-pra-dev`.
- O detalhamento acrescenta tarefas ao arquivo de dados do bloco em [`backlog/`](backlog/) e roda o script (seção 7). Assim o backlog fica reproduzível.

## 3. Modelos

| Modelo | Arquivo | Campos |
|---|---|---|
| Tarefa | [`.github/ISSUE_TEMPLATE/tarefa.yml`](../../.github/ISSUE_TEMPLATE/tarefa.yml) | O que é (1 frase) · Épico · Decisões e telas · Critérios de aceite · Camada · Depende de · Decisão pendente (só se houver) · Pronto quando |
| Épico | [`.github/ISSUE_TEMPLATE/epico.yml`](../../.github/ISSUE_TEMPLATE/epico.yml) | Objetivo · Decisões · Telas · Fora de escopo · Tarefas (lista `- [ ] #N`) · Épico pronto quando |

Regras de escrita:
- **Nada de decisão inventada.** Tudo cita D-xxx, T-xxx, ADR ou ENG existentes. Se faltar decisão, a tarefa leva a seção "⚠ decisão pendente" e o rótulo `bloqueado`, e a pergunta vai para o dono em linguagem simples.
- **Critério de aceite verificável**, em português simples, com número do domínio quando houver (ex.: "250 garrotes × 100 g/cab/dia × 4 dias = 100 kg = 4 sacos de 25 kg").
- **"Pronto quando"** é a Definição de Pronto do manual (seção 11): testes dos critérios, CI verde, checklist de revisão, revisão de agente, aprovação do dono quando for regra de negócio ou tela, sem comentários no código, PR com `Closes #N`.
- Tarefa de tela só começa com a **prancheta T-xxx aprovada no Paper** (ENG-161).

## 4. Rótulos

| Grupo | Rótulos | Para quê |
|---|---|---|
| Tipo | `épico`, `tarefa` | Separa épicos de tarefas |
| Camada (ADR 0010) | `camada:dominio`, `camada:aplicacao`, `camada:adaptador`, `camada:tela`, `camada:banco`, `camada:infra` | Onde está a maior parte do trabalho. Tarefa só de documentação não leva rótulo de camada |
| Área | `area:fundacao`, `area:campo`, `area:consultor`, `area:fazenda`, `area:pastagem`, `area:planos`, `area:gestao`, `area:ia`, `area:migracao`, `area:design-system` | Filtrar por assunto |
| Status | os rótulos de fluxo que já existiam (seção 5) | Em que pé está |
| Prioridade | `fora-do-caminho-critico` | Tarefa que continua no backlog mas não bloqueia o Núcleo · 15 dias (D-910) |

## 5. Fluxo de status

Os rótulos de fluxo já existiam no repositório e são reaproveitados. Uma tarefa tem **no máximo um** rótulo de status por vez (exceto `ready-for-agent`, que acompanha `pronto-pra-dev`).

| Rótulo | Significa | Quem põe |
|---|---|---|
| _(sem rótulo)_ | No backlog: ainda tem dependência aberta | — |
| `spec` / `spec-aprovada` | Tarefa que precisa de spec antes (ex.: épico grande de outro bloco) e a spec foi aprovada | Coordenador / dono |
| `design` | Falta prancheta aprovada no Paper | Coordenador |
| `bloqueado` | Falta decisão do dono ou algo externo (a issue diz o quê) | Quem achou o bloqueio |
| `pronto-pra-dev` | Dependências fechadas, decisões e telas aprovadas: pode começar | Coordenador |
| `ready-for-agent` | Além de pronta, está descrita o bastante para um agente pegar sozinho | Coordenador |
| `em-dev` | Alguém pegou e a branch existe | Quem pegou |
| `revisao` | PR aberto, em revisão de agente e do dono | Autor do PR |
| `devolvido` | A revisão pediu mudanças | Revisor |
| _(fechada)_ | PR com `Closes #N` entrou na `main` | Automático |

Ao fechar uma tarefa, o coordenador confere as tarefas que dependiam dela e passa para `pronto-pra-dev` as que ficaram sem dependência aberta.

## 6. Como um agente pega uma tarefa

1. Escolher uma tarefa com `pronto-pra-dev` (de preferência também `ready-for-agent`) do marco da vez, conferir que todas as issues de "Depende de" estão fechadas e trocar o rótulo para `em-dev`.
2. Ler o manual, a ADR 0010 e as decisões e telas citadas. Se faltar decisão, parar, marcar `bloqueado` e perguntar ao dono.
3. Criar a branch `<tipo>/<assunto>` a partir da `main` (ENG-130).
4. Fazer só o que a tarefa pede, com testes primeiro no domínio (ENG-101), em commits legíveis (ENG-131, ENG-132).
5. Abrir o PR com o modelo de ENG-134, `Closes #N` e o checklist; trocar o rótulo para `revisao`.
6. Depois do merge, a issue fecha sozinha; o épico tem a caixa marcada pelo GitHub.

## 7. Arquivos de dados e script

- [`backlog/epicos.json`](backlog/epicos.json): todos os épicos da v1.
- [`backlog/fase-0.json`](backlog/fase-0.json), [`backlog/campo.json`](backlog/campo.json) e [`backlog/nucleo.json`](backlog/nucleo.json): tarefas detalhadas, com `chave`, `epico`, `camada`, critérios, dependências (por chave) e decisão pendente.
- [`backlog/criar-backlog.py`](backlog/criar-backlog.py): cria o que faltar (épicos, depois tarefas em ordem de dependência), liga cada tarefa ao épico e ao marco, preenche a lista de tarefas dos épicos e grava [`backlog/numeros.json`](backlog/numeros.json) (chave → número da issue). Rodar de novo não duplica: issue com o mesmo título é reaproveitada. Atenção: o script reescreve o corpo dos épicos a partir do JSON; mudança feita à mão no corpo de um épico precisa ir também para o JSON.
- Para detalhar um bloco novo: acrescentar o arquivo do bloco em `ARQUIVOS_DE_TAREFAS` e rodar `python3 docs/engenharia/backlog/criar-backlog.py` (precisa do `gh` autenticado).

## 8. Núcleo · 15 dias

> Decisão D-910 (01/12/2026). Metodologia: [spec 0005](../specs/0005-metodologia-manejo-pastagem/metodologia.md) (D-911 a D-918). Regra do PAN e do balanço por época: [spec 0006](../specs/0006-planejamento-alimentar/regra.md) (propostas revisáveis). Dados: [`backlog/nucleo.json`](backlog/nucleo.json).

### 8.1 Épicos e tarefas

| Épico | Tarefas |
|---|---|
| #303 Banco do núcleo e importação do app atual | #313 seed do app atual · #314 padrões · #315 equipe · #316 parâmetros do pasto e vedação · #317 nutrição · #318 documentos e entrega · #319 schema `migracao` · #320 a #324 importação e conferências · #341 leitura no app |
| #304 Regras no domínio | #326 objetos de valor · #327 padrões · #328 suporte · #329 rebanho e tamanho de lote · #330 lotação · #331 projeção de peso · #332 balanço forrageiro · #333 PAN · #334 documento versionado · #335 autorização |
| #305 Entrar no PC, casca e seletor | #345 login por e-mail · #346 2FA · #347 componentes de dados · #348 casca, carteira e abas |
| #306 Lotação e cadastro de pastos | #311 Paper · #336 e #337 casos de uso · #342 comandos de cadastro · #349 pastos · #350 lotação · #354 revisão da importação |
| #307 Planejamento forrageiro | #338 caso de uso · #351 tela |
| #308 PAN | #325 Paper · #339 casos de uso · #352 tela |
| #309 Padrões Máxima editáveis | #312 Paper · #340 casos de uso · #344 comandos · #353 telas |
| #310 Entrega, produção e validação | #343 comandos de publicação · #355 PDF · #356 produção · #357 importar fazendas reais (**bloqueada**: o dono escolhe as fazendas e aprova) · #358 validação e aceite |

Da Fase 0, o núcleo precisa de: #196 (CI bloqueante), #198 (modelo de PR), #200 (domínio compartilhado), #202 (autorização), #206 (tipos), #208 (base das Edge Functions), #210 (`apps/central`), #211 (variáveis), #213 (homologação), #214 a #217 (tokens, botão, campo e selo).

### 8.2 Cronograma (4 agentes em paralelo)

Cada célula é a ordem de trabalho do agente no bloco. A tarefa só começa com as dependências fechadas (o corpo de cada issue diz quais); quem termina antes puxa a próxima tarefa desbloqueada do mesmo bloco.

| Dias | Agente A · domínio | Agente B · banco e importação | Agente C · aplicação e servidor | Agente D · Paper, casca e telas | Dono |
|---|---|---|---|---|---|
| 1–2 | #200 (termina) → #326 → #327 | #206 (termina) → #313 → #319 → #314 | #202 → #208 → #334 | #210 e #214 (terminam) → #311, #312, #325 no Paper | Aprova as pranchetas do Paper até o dia 3 e responde as pendências da spec 0006 (seção 9) |
| 3–4 | #328 → #329 → #331 | #315 → #316 → #317 → #318 | #335 → #333 → #196, #198 | #215, #216, #217 → #347 | — |
| 5–6 | #330 → #332 | #320 → #322 → #321 | #339 → #340 → #337 | #345 → #348 → #211 | — |
| 7–8 | #336 → #338 | #323 → #324 | #344 → #342 → #341 | #346 → #213 → #356 (preparo) | Aprova o PR das migrations de produção (#356) |
| 9–10 | #343 | #349 | #352 | #353 → #354 | Escolhe as 2 ou 3 fazendas e aprova a importação (#357) até o dia 12 |
| 11–12 | #350 | #351 | #352 (termina) → correções | #355 → #356 | — |
| 13 | correções | #357 (importação em produção) | correções | correções | Acompanha a importação |
| 14–15 | #358 com o dono e correções | #358 | #358 | #358 | Valida com os consultores e dá o aceite |

### 8.3 Caminho crítico

```text
#200 → #326 → #327 → #328 → #330 → #336 → #338 → #343 → #351/#350 → #358
#206 → #314 → #316 → #320 → #322 → #324 ─┐
                       #345 → #346 → #356 ┴→ #357 → #358
Portões do dono: Paper (#311, #312, #325) até o dia 3 · fazendas e aprovação de produção (#357) até o dia 12
```

- A cadeia mais longa é a do **domínio da lotação até a publicação** (10 tarefas em sequência). Por isso o agente A só faz domínio e aplicação da pastagem, e o resto anda ao lado.
- A segunda é a do **banco até a importação em produção**; ela tem um dia de folga.
- Folga total: os dias 14 e 15 são a validação; atraso em qualquer portão do dono empurra a validação.
- Se faltar tempo, sai primeiro (nesta ordem): #346 vai para depois da validação só se o dono aceitar o risco (D-740), #353 (os padrões ficam com a versão 1 carregada pela #314), #354 (a revisão da importação é feita pelos comandos), #355 (o PDF vem logo depois do aceite).

### 8.4 O que saiu do caminho crítico (Fase 0)

Continuam no marco Fase 0, abertas e com o mesmo escopo, com o rótulo `fora-do-caminho-critico` e um comentário explicando: #195 (rastreio), #197 (commitlint, gitleaks, knip), #201 (distribuição no domínio; a #333 cria `Sacos` se ela não tiver entrado), #203 e #204 (caso de uso e contrato da distribuição), #207 (seed do `central`; o núcleo usa o seed do app atual importado), #209 (`registrar-eventos`), #212 (Sentry), #218 (faixa de sincronização), #219 e #220 (banco local e fila offline), #221 (tela de campo), #222 (leitura de distribuições) e #223 (teste do modo avião, que continua sendo o critério de saída da Fase 0 para o campo).

### 8.5 Decisões pendentes do núcleo

- Spec 0006, seção 9: nomes (V-01), cabeças do PAN sem projeção (P-01, suspende a D-319 no núcleo), preencher com o uso atual (P-02, exceção à D-300), preço pelo custo do insumo (P-05), mês de início das águas (F-01) e curva no balanço (F-04). Nenhuma bloqueia o início: as tarefas seguem a proposta e o dono pode mudar na revisão do PR.
- #329: mapeamento categoria → classe de tamanho de lote (D-918), confirmado no PR.
- #335: consultor registra vedação e corrige categoria de lote no núcleo, porque a fazenda ainda não usa a Central.
- #345: no núcleo, o login por e-mail não pede o celular (T-002); o celular fica para a fase do campo (D-314).
- #357: quais 2 ou 3 fazendas e a aprovação para rodar em produção (**bloqueada**).
