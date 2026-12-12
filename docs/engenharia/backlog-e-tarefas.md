# Planejamento e tarefas · Central Máxima

> Dono: @jvsurmano123 · Versão 3.0 · 10/12/2026 · **Modo entrega (D-1024, D-1025):** um agente por módulo, sem tickets filhos, e pronto = CI verde. A leitura obrigatória é [`regras-essenciais.md`](regras-essenciais.md).
> O planejamento segue a **metodologia do Traycer**, com as skills `traycer-*`, e vive num épico privado do Traycer. O GitHub guarda **só código, PRs e CI**. As issues antigas foram fechadas em 07/12/2026 com o aviso "migrado para o Traycer", e não se abrem issues novas.

---

## 1. As etapas e a skill de cada uma

| Etapa | Skill | O que produz | Formato do artefato |
|---|---|---|---|
| Brief do épico | `traycer-epic-brief` | O que é, quem é afetado, por que agora, o que entra e o que fica fora. Nível de orientação, sem fluxos nem desenho técnico | HTML quando há tabela de escopo ou diagrama; senão, markdown `spec` |
| Core Flows | `traycer-core-flows` | Jornadas, estados, ramos e as decisões de comportamento visível, no nível do produto | HTML; telas em rascunho num canvas filho (`traycer-canvas`) |
| Plano técnico | `traycer-tech-plan` | As decisões técnicas que sustentam o resto, com alternativas e justificativa, apoiadas no código real. Pula-se em mudança pequena ou óbvia | HTML (markdown só se for prosa sem nada a diagramar) |
| Quebra em tickets | `traycer-ticket-breakdown` | Os tickets e a visão de dependências, aprovados pelo dono. Sem tickets de deploy ou monitoramento, salvo pedido do dono | Um markdown `ticket` por pasta `tickets/<nome>/index.md` |
| Execução | `traycer-execute` | Os tickets implementados por agentes filhos, em lotes, com o alinhamento conferido | Código e PRs; desvios técnicos registrados num `spec` da execução |
| Implementação | `traycer-implement` | O trabalho de um ticket, com o relatório para o coordenador | Branch e PR |
| Revisão | `traycer-review` | Achados priorizados e conferidos no código | Resposta ao coordenador (artefato só se o dono pedir) |

Também em uso:

| Quando | Skill |
|---|---|
| Testar um artefato antes de alguém depender dele | `traycer-artifact-critique`, por um agente novo que não escreveu o artefato |
| Uma mudança de requisito afeta várias camadas | `traycer-revise-requirements`, propagando na ordem produto → técnico → tickets. Se algum ticket já foi implementado, pergunta ao dono como refazê-lo |
| Mostrar ao dono o que mudou num trabalho grande | `traycer-changeset-walkthrough`, só quando ele pedir ou aceitar |
| Limpar worktrees antigas | `traycer-housekeeping`, só com aprovação do dono |

## 2. Princípios (de `traycer-references/philosophy.md`)

- O planejamento é uma conversa com o dono: perguntar, expor suposições e pressionar os pontos difíceis. Cada decisão vem com as opções reais e uma recomendação.
- Uma decisão só está fechada quando o dono se posicionou sobre ela de forma concreta. O que está em aberto fica escrito como em aberto, nunca como resolvido.
- Planejar as decisões que dão forma ao trabalho, não cada detalhe.
- Chamar uma skill de planejamento é pedir discussão, não aprovação para redigir. O brief só é redigido depois que o dono confirma o enquadramento; o Core Flows, depois que o comportamento importante está alinhado. Durante a discussão, canvas e HTML exploratórios são bem-vindos, marcados como proposta.
- Quando a pesquisa ou a implementação revela algo que muda a abordagem, para tudo e realinha com o dono.
- Toda decisão de produto entra no **registro de decisões** do épico, com o próximo número livre (`D-xxx`). Decisão nova que muda uma antiga diz qual revoga ou ajusta.

## 3. Antes de escrever o plano técnico

Antes de redigir o plano, o coordenador escreve ao dono uma **checagem de prontidão** curta, com três pontos:
- o que ainda está vago;
- quais respostas deixaram a implementação em aberto;
- quais inferências foram feitas em silêncio.

Depois propõe redigir e espera o dono confirmar.

## 4. Ticket = módulo (D-1024)

- O ticket da frente (E2, E3, … G8) é o **contrato inteiro do módulo**: banco, functions, domínio, leitores, telas e testes.
- Ele diz o que entra, o que fica fora, as dependências e as decisões `D-xxx` e telas `T-xxx` que governam o módulo.
- **Não há tickets filhos.** Onde já existem subtickets por tela (E2, E5, E6, E7), eles são o checklist do módulo, entregue pelo mesmo agente.
- Status do ticket: 0 a fazer, 1 em andamento, 2 concluído. O ticket vai para 2 quando o PR do módulo entra com o CI verde.
- **A tela não espera o Paper.** A prancheta, se existir, é referência; se não existir, a tela segue o `DESIGN.md` e o padrão das telas existentes.

## 5. Execução

1. O coordenador dá **um módulo por agente**. O agente decide os detalhes sozinho e só pergunta ao coordenador o que muda uma regra de negócio, sempre com `expectReply: true`. O agente nunca fala com o dono.
2. O agente entrega num PR por módulo, ou em poucos PRs grandes. Antes do relatório, ele faz merge da `origin/main` e deixa o CI verde.
3. O relatório ao coordenador traz:
   - o PR, o SHA e o CI;
   - o que entregou e o que ficou de fora;
   - as decisões que tomou sozinho.
4. **Revisão:**
   - **PR que toca migration, RLS, auth ou Edge Function:** o revisor segura, numa rodada, só por segurança ou perda de dado ([`checklist-revisao.md`](checklist-revisao.md)).
   - **Os outros PRs:** entram com o CI verde. O revisor lê depois do merge e abre uma correção se achar algo grave.
5. **Desalinhamento de produto** (uma decisão do dono não cumprida): o coordenador corrige, ou chama o dono se houver opções reais.

## 6. Complementos deste repositório

- **Testes no CI do GitHub.** A `main` é protegida: o merge só acontece pelo PR, com os checks obrigatórios verdes. Os jobs pulados pelo filtro de caminhos contam como aprovados. Na VPS, só roda o teste leve.
- **Descrição do PR:**
  - segue a ENG-134;
  - cita o ticket do módulo no Traycer e as decisões;
  - não usa `Closes #N`.
- **Migration:** a versão é a data e a hora reais do push (`AAAAMMDDHHMMSS`), acima da última da `main` e sem repetir (confira com `ls supabase/migrations | sort | tail`). Se a `main` tiver uma versão maior na hora do merge, faça `git mv` para o horário atual.
- **Antes do push (D-1027):** o `tsc` do pacote mexido e os testes dos arquivos mexidos, verdes, com `pesado <comando>`. Um push só, com todas as correções.
- **Merge:** o coordenador faz o merge com o CI verde no SHA do PR (`merge_method=merge`), e a branch é apagada depois.

```bash
gh api -X PUT repos/jvsurmano123/sal-projeto-v1/pulls/<N>/merge \
  -f merge_method=merge -f sha=<headRefOid lido com gh pr view>
```

## 7. O que não se usa mais

- Issues, marcos, rótulos de status e quadro do GitHub Projects.
- Os modelos `.github/ISSUE_TEMPLATE/`, os arquivos de dados e o script que geravam o backlog no GitHub (`docs/engenharia/backlog/`).
- `Closes #N` nos PRs.
- Até a primeira entrega (D-1024, D-1025): tickets filhos, prova critério a critério (ENG-145, ENG-146), tabela do parecer (ENG-234) e prancheta aprovada como trava (ENG-161).

As issues fechadas continuam no GitHub como histórico, só para consulta.
