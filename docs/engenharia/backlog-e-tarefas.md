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
| 1 | Fase 0 · Fundação e esqueleto | Monorepo, CI bloqueante, ambientes, design system mínimo e o esqueleto ponta a ponta (lançar distribuição offline e ver no PC) |
| 2 | Bloco 1 · Acesso e cadastro | Entrar, convite, perfis e permissões, cascas e estrutura da fazenda: o campo depende disso |
| 3 | Bloco 2 · Campo | O app de campo inteiro, que valida o offline (D-895) |
| 4 | Bloco 3 · Consultor | Rotina, carteira, página do cliente, visitas, implantação, documento versionado e entregas |
| 5 | Bloco 4 · Painel do dono e fechamento | Fazenda dono/gerente, aprovações, projeção de rebanho, PAN e fechamento de consumo |
| 6 | Bloco 5 · Pastagem, planos, gestão e IA | Pastagem e mapa, demais planos, estoque no escritório, gestão, padrões Máxima, IA, documentos e API |
| 7 | Migração e dia D | Migração das 15 fazendas (spec 0004), treinamento, central de ajuda e virada |

O PAN e a projeção de rebanho ficam no Bloco 4, junto do fechamento, porque o fechamento mede o real contra o PAN (D-086 a D-091) e o PAN só é publicado com a projeção (D-319). Até lá, o campo lê o PAN vigente dos dados de teste.

## 2. Planejamento em ondas

- Só os marcos escolhidos pelo dono têm tarefas detalhadas. Hoje: **Fase 0** e **Bloco 2 · Campo** (o campo inteiro, que valida o offline, D-895).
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
- [`backlog/fase-0.json`](backlog/fase-0.json) e [`backlog/campo.json`](backlog/campo.json): tarefas detalhadas, com `chave`, `epico`, `camada`, critérios, dependências (por chave) e decisão pendente.
- [`backlog/criar-backlog.py`](backlog/criar-backlog.py): cria o que faltar (épicos, depois tarefas em ordem de dependência), liga cada tarefa ao épico e ao marco, preenche a lista de tarefas dos épicos e grava [`backlog/numeros.json`](backlog/numeros.json) (chave → número da issue). Rodar de novo não duplica: issue com o mesmo título é reaproveitada. Atenção: o script reescreve o corpo dos épicos a partir do JSON; mudança feita à mão no corpo de um épico precisa ir também para o JSON.
- Para detalhar um bloco novo: acrescentar o arquivo do bloco em `ARQUIVOS_DE_TAREFAS` e rodar `python3 docs/engenharia/backlog/criar-backlog.py` (precisa do `gh` autenticado).
