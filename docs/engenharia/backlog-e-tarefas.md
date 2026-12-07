# Planejamento e tarefas · Central Máxima

> Dono: @jvsurmano123 · Versão 2.0 · 07/12/2026 · Regra do manual: [ENG-139](manual.md#10-git-e-pr)
> Onde fica o planejamento: no **Traycer**, num épico privado da Central Máxima. Lá ficam o brief, os fluxos, o plano técnico, os tickets, o registro de decisões (D-xxx) e o inventário de telas (T-xxx).
> O GitHub guarda **só código, PRs e CI**. As issues antigas foram fechadas em 07/12/2026 com o aviso "migrado para o Traycer". Não se abrem issues novas.

---

## 1. Por que mudou

- **Uma fonte só.** Antes, o mesmo trabalho vivia em issues, rótulos, quadro e docs no repositório, e tudo ficava desatualizado.
- **Repositório público.** Regras e números do negócio não devem ficar expostos em issues e docs abertos.
- **Agentes trabalham a partir de artefatos.** Os tickets do Traycer trazem o contexto inteiro de que o agente precisa, e não dependem de rótulos nem de quadro.

## 2. Como o trabalho anda

```text
Épico (brief)
 └── Core Flows ........ o que a pessoa faz e vê
      └── Plano técnico ... como construir
           └── Tickets ....... uma coisa só cada, prontos para um agente
                └── um PR por ticket → revisão → CI verde → merge
```

| Etapa | O que sai | Quem faz |
|---|---|---|
| Brief do épico | O que é, quem é afetado, escopo e o que fica fora | Coordenador (agente), com as decisões do dono |
| Core Flows | Jornadas, estados, ramos e as decisões de comportamento | Coordenador, perguntando ao dono o que for de produto |
| Plano técnico | Como construir: camadas, contratos, dados, riscos e fornecedores | Coordenador |
| Tickets | Uma coisa só por ticket, com critérios de aceite verificáveis | Coordenador |
| Execução | Branch, código, testes e PR | Agente de implementação |
| Revisão | Parecer independente, com o CI como evidência | Agente revisor, que nunca é o mesmo que implementou |
| Merge | Merge travado no SHA aprovado, com o CI verde | Coordenador |

Toda decisão de produto entra no **registro de decisões** do Traycer, com o próximo número livre (`D-xxx`). Decisão nova que muda uma antiga diz qual revoga ou ajusta. Nada de decisão inventada: se faltar regra, a pergunta vai para o dono antes do ticket.

## 3. Quem faz o quê

- **Coordenador e revisores:** modelo de raciocínio forte. Decidem, especificam, documentam e revisam.
- **Implementação e correções:** modelo de custo menor. Implementa sempre a partir de um ticket fechado, ou da nota exata da revisão.
- **Dono:** responde às perguntas de produto, aprova conteúdos e fornecedores e dá o aceite. Também faz as ações que exigem segredo ou acesso de produção (Vercel, Supabase, environment `producao`).

## 4. Ticket

Um ticket do Traycer traz, sem depender de nada fora dele:

- **O que é**, em uma frase;
- **Decisões e telas** cobertas (`D-xxx`, `T-xxx`, ADR, ENG);
- **Critérios de aceite** verificáveis, em português simples, com número do domínio quando houver;
- **Camada** (ADR 0010) e **arquivos prováveis**;
- **Depende de** (outros tickets);
- **Pronto quando:** a Definição de Pronto do manual (seção 11).

Ticket de tela só começa com a **prancheta aprovada no Paper** (ENG-161).

## 5. PR

- Uma branch por ticket, a partir da `main` (ENG-130). Um PR faz uma coisa só (ENG-132).
- A descrição segue o modelo da ENG-134. Na linha "Por quê" ficam o **título do ticket no Traycer** e as decisões e telas cobertas. Não se usa `Closes #N`.
- A `main` é protegida: o merge só acontece com os checks obrigatórios do CI verdes (os jobs pulados pelo filtro de caminhos contam como aprovados) e pelo PR, nunca por push direto.
- O merge é feito **travado no SHA revisado**:

```bash
gh api -X PUT repos/jvsurmano123/sal-projeto-v1/pulls/<N>/merge \
  -f merge_method=merge -f sha=<headRefOid lido com gh pr view>
```

## 6. Revisão

- Todo PR passa por um **revisor independente**, que não escreveu o código. Ele lê o diff, confere os critérios do ticket, usa o CI como evidência e, quando há regra de negócio, faz prova por mutação.
- O parecer é **APPROVE** ou **REQUEST_CHANGES**, com a nota exata do que corrigir (arquivo e linha). A correção volta para o agente de implementação.
- Checklist: [`checklist-revisao.md`](checklist-revisao.md).

## 7. O que não se usa mais

- Issues, marcos, rótulos de status e quadro do GitHub Projects.
- Os modelos `.github/ISSUE_TEMPLATE/` e os arquivos de dados e o script que geravam o backlog no GitHub (`docs/engenharia/backlog/`).
- `Closes #N` nos PRs.

As issues fechadas continuam no GitHub como histórico, só para consulta.
