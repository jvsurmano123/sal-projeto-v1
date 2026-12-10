# Planejamento e tarefas · Central Máxima

> Dono: @jvsurmano123 · Versão 2.2 · 10/12/2026 (só o filho grave segura o pai, D-1018; o coordenador aprova as pranchetas, D-1017; a 2.1 trouxe o critério de aceite, o ticket concluído e a revisão pela decisão: ENG-145, ENG-146, ENG-234) · Regras do manual: [ENG-139](manual.md#10-git-e-pr), [ENG-145 e ENG-146](manual.md#11-definição-de-pronto-dod), [ENG-234](manual.md#10-git-e-pr)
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

## 4. Ticket (`traycer-ticket-breakdown`)

- Cada ticket é um artefato próprio e se basta para o agente que vai implementar. Ele diz o que entra e o que fica fora, as dependências e quais artefatos de planejamento o governam: brief, Core Flows, plano técnico e as decisões `D-xxx` e telas `T-xxx`.
- Prefira tickets **do tamanho de uma história**, agrupados por componente, preocupação, fluxo ou camada: o menor conjunto útil, não um ticket por função.
- A sequência põe as dependências primeiro, e cada ticket deixa o código funcionando.
- **Critério de aceite** (ENG-146): cada um diz o comportamento, a decisão que o origina e as camadas onde precisa valer (domínio, servidor, banco, tela, aparelho). Ex.: "o gerente recebe a transferência depois de 2 dias sem resposta do capataz, contados pela hora do servidor (D-969): no servidor e na T-543". "Os testes passam", "o CI fica verde" e "o revisor aprova" não são critério, nem nos tickets de correção. Critério que depende de decisão "a confirmar" bloqueia o ticket até a decisão entrar no registro.
- O ticket tem `status` (0 a fazer, 1 em andamento, 2 concluído). Ele só vai para 2 quando cada critério de aceite tem a sua prova (ENG-145); o merge do PR não fecha o ticket. Filho aberto só segura o pai se for grave (D-1018). Um diagrama de que o ticket precise vira um artefato HTML ao lado dele.
- Ticket de tela só começa com a prancheta aprovada no Paper (ENG-161). O coordenador e o revisor aprovam a prancheta que segue o `DESIGN.md` e as decisões já tomadas; só a que muda regra de negócio vai ao dono (D-1017).

## 5. Execução (`traycer-execute` e `traycer-implement`)

1. O coordenador lê os artefatos e os tickets, e agrupa em **lotes** os tickets que podem correr em paralelo, respeitando as dependências.
2. **Despacha o lote inteiro**, com um agente filho por ticket. Cada filho recebe limites de escopo explícitos e o aviso de que há outros agentes no mesmo código, sem desfazer o trabalho um do outro. O próximo lote só começa quando todos os filhos do atual responderem.
3. O filho segue o `traycer-implement`:
   - pergunta ao coordenador quando a dúvida afeta correção, escopo, compatibilidade ou comportamento visível;
   - decide sozinho as escolhas locais;
   - ao terminar, relata as interpretações, os desvios intencionais, os trade-offs, o que verificou e os riscos que ficaram, e lista **cada critério de aceite com a sua prova** (arquivo e nome do teste, ou o job do CI) e o que não foi entregue (ENG-145).
4. **Revisão:** o coordenador decide o alinhamento com duas lentes:
   - **produto**: as decisões do dono são inegociáveis, e todo desvio é corrigido;
   - **técnica**: o desvio é aceito se não muda o resultado nem fere uma restrição, e fica registrado.

   A leitura do código vai para um agente revisor novo, com o `traycer-review` (lentes de base, correção em contexto, reuso, simplificação, eficiência, altitude e alinhamento). Neste repositório, quem escreveu o código nunca o revisa. Todo achado é conferido no código antes de ser relatado. O revisor parte das decisões, não do diff (ENG-234): antes de olhar os testes, lista os comportamentos que as decisões e os critérios pedem, e o parecer traz a tabela comportamento esperado × teste × veredito.
5. O coordenador age sobre os achados:

| Achado | O que fazer |
|---|---|
| Bem implementado, com cada critério de aceite provado (ENG-145) | Marca o ticket como concluído |
| Parte do escopo ficou para depois, e é grave (segurança, perda de dado ou quebra: comportamento errado visível ao usuário ou dado errado) | Cria um ticket filho com o que falta e o porquê; o pai fica em andamento até o filho fechar (ENG-145, D-1018) |
| Parte do escopo ficou para depois, e é menor (acessibilidade, teste extra de reforço, aviso de texto, limpeza, nota de parecer) | Cria o ticket filho direto no backlog "depois do dia D" (`tickets/backlog-pos-dia-d`), com link a partir do pai; o pai pode ser concluído (D-1018) |
| Problema pequeno | Cria um ticket de correção abaixo do original e devolve ao mesmo agente, que corrige com novos commits no PR do ticket original (antes do merge). Revalida até ficar certo |
| Desvio técnico, mas tecnicamente correto | Registra o desvio e o motivo num `spec` da execução |
| Desalinhamento de produto ou desvio grande | Para e chama o dono: diz o que desviou e dá as opções |

6. **Protocolo do laço** (`traycer-references/loop-protocol.md`):
   - em todo momento, exatamente um agente deve o próximo passo;
   - toda passagem real de trabalho vai com `expectReply: true`;
   - nunca se encerra um turno no meio do trabalho sem algo em andamento: quem para devolve o passo com `expectReply: true`, e o coordenador pode agendar um retorno;
   - o filho nunca fala com o dono, só com o coordenador.
7. Com todos os tickets concluídos, o coordenador manda ao dono um resumo curto.

## 6. Complementos deste repositório

As skills do Traycer não cobrem os pontos abaixo. Eles valem junto com elas:

- **Modelos:** o coordenador e os revisores usam um modelo de raciocínio forte; a implementação e as correções usam um modelo de custo menor, sempre a partir de um ticket fechado ou da nota exata da revisão.
- **Testes no CI do GitHub.** A revisão usa o CI como evidência. A `main` é protegida: o merge só acontece pelo PR, com os checks obrigatórios verdes. Os jobs pulados pelo filtro de caminhos contam como aprovados.
- **Um PR por ticket** (ENG-132); o ticket de correção entra no PR do original. A descrição segue a ENG-134. Na linha "Por quê" ficam o título do ticket no Traycer e as decisões e telas cobertas. Não se usa `Closes #N`.
- **Merge:** o coordenador faz o merge depois do APPROVE do revisor e com o CI verde nesse SHA. Durante a construção, o dono delegou ao coordenador a aprovação, inclusive dos PRs de regra de negócio e de tela (D-924, ENG-135), e pode pedir para revisar qualquer PR. Com o `strict`, a branch precisa estar em dia com a `main`: atualizar a branch muda o SHA, e o novo SHA precisa de novo parecer. Usa-se `merge_method=merge` (ENG-138), e a branch é apagada depois.
- **O merge é travado no SHA revisado:**

```bash
gh api -X PUT repos/jvsurmano123/sal-projeto-v1/pulls/<N>/merge \
  -f merge_method=merge -f sha=<headRefOid lido com gh pr view>
```

- Checklist de revisão: [`checklist-revisao.md`](checklist-revisao.md).

## 7. O que não se usa mais

- Issues, marcos, rótulos de status e quadro do GitHub Projects.
- Os modelos `.github/ISSUE_TEMPLATE/`, os arquivos de dados e o script que geravam o backlog no GitHub (`docs/engenharia/backlog/`).
- `Closes #N` nos PRs.

As issues fechadas continuam no GitHub como histórico, só para consulta.
