# ADR 0008 · Central Máxima: sincronização offline

> Autor: Arquiteto · Data: 27/11/2026 · Atualizada: 01/12/2026 · Status: **aceita**. Motor: **evolução da fila própria** (D-894), validada por testes automáticos durante o desenvolvimento (D-896). A prova de conceito foi cancelada (D-893).
> Decisões de origem: D-189, D-202, D-206 a D-209, D-222, D-712, D-713, D-711, D-729, D-893 a D-898 no registro de decisões de produto (mantido no Traycer)

## Contexto
O Sal tem uma fila própria de escrita offline (outbox + Dexie, ~6 mil linhas em `src/lib/outbox`) e um pacote de campo por fazenda. Funciona, mas foi a área que mais quebrou: houve 22 `fix(outbox)` desde out/2026, e ela só ficou estável depois de cerca de 50 issues (ADR 0004).

A Central multiplica as exigências:
- muitos tipos novos de lançamento offline (D-202);
- consultor baixando a fazenda que escolher (D-189);
- histórico completo no aparelho (D-712);
- conflitos indo para revisão (D-206);
- tudo isso num Android de entrada (D-230), com fazendas de até 30 mil cabeças (D-232).

## Princípios aceitos (valem para qualquer motor)
1. **O aparelho grava eventos localmente** (ADR 0007) e os envia quando há sinal. O servidor revalida com o núcleo (ADR 0006).
2. **Cada evento carrega a versão da entidade** que o aparelho conhecia. Se o servidor já tem outra versão, vinda de outro aparelho, o evento vai para **revisão** pelo admin da fazenda ou pelo consultor (D-206, D-207). Eventos sem conflito entram direto.
3. **O aparelho baixa a fazenda com o histórico completo** (D-712). Se os testes de fazenda grande (D-896) mostrarem que isso não cabe no Android de entrada, a alternativa é uma janela de histórico, e a decisão volta para o dono.
4. **Sem limite de dias offline** (D-209): o app sempre deixa lançar e mostra um aviso forte depois de X dias sem sincronizar.
5. **Rascunhos de planos têm trava** por usuário; quem libera a trava é o gestor (D-208, D-222).
6. **Fotos e áudios** são comprimidos e enviados em segundo plano (D-729).
7. **Toda sincronização é observável** no painel de saúde por fazenda e aparelho (D-733).
8. **Entre correções da mesma distribuição, vale a que chegou por último ao servidor** (`sincronizado_em`), e não a que foi registrada por último no aparelho. Os relógios dos aparelhos não são confiáveis, e um aparelho que passou dias sem sinal não pode sobrescrever uma correção mais nova que já chegou. Adendo de 15/12/2026, do #639 (C5).

## Decisão
**Evoluir a fila própria** (outbox + Dexie) para eventos com versão da entidade (D-894). A opção B (motor pronto, ex.: PowerSync) foi descartada pelo dono: o caminho já está claro, e ela traria dependência e custo mensal.

| Opção | Prós | Contras |
|---|---|---|
| **A. Evoluir a fila própria (escolhida)** | Já roda nas fazendas; sem dependência nem custo externos; controle total | Muito código próprio para manter; foi a área mais instável (mitigado pelos testes abaixo) |
| B. Motor pronto (ex.: PowerSync) | Sincronização, cache e reconexão prontos | Dependência externa, custo mensal, curva de aprendizado |

## Validação (D-895 a D-897)
Sem prova de conceito separada (D-893). O offline é validado **construindo o módulo de campo inteiro** e cobrindo-o com **testes automáticos escritos junto com o código** (manual, seção 7 e ENG-106). Cenários obrigatórios:
- dias sem sinal com centenas de lançamentos, depois o envio;
- sinal caindo e voltando durante o envio (idempotência);
- reenvio do mesmo evento;
- conflito entre dois aparelhos no mesmo lote, indo para revisão (D-206);
- atualização do app com eventos pendentes na fila;
- fazenda grande sintética (D-232: 30 mil cabeças, 300 pastos, ~135 mil eventos), para tamanho do pacote e tempo de abertura (D-743).

**Critério de aprovado (D-897): nenhum lançamento perdido nem duplicado**, em todos os cenários. Os números de desempenho seguem o orçamento do manual (ENG-185) e não travam a aprovação.

## Consequências
- A fila atual tem histórico de instabilidade (22 `fix(outbox)`): os testes de perda e duplicação são **bloqueantes no CI** desde o primeiro PR do módulo de campo.
- O modelo de dados (eventos, versões, datas) segue como na spec 0003.
- O módulo de campo é o primeiro a ser construído com dados de verdade; a camada de dados das telas começa nele (D-898).
- Sem custo mensal de motor de sincronização na estimativa de D-804.

## Explicação para o dono
Funcionar sem internet é o que mais deu trabalho no app atual. Em vez de parar 2 semanas para um teste separado, vamos usar o nosso próprio mecanismo, que já funciona nas fazendas, e melhorá-lo enquanto construímos o campo de verdade. A cada entrega, testes automáticos simulam celular sem sinal, sinal caindo, dois celulares no mesmo lote e atualização do app. A regra para aprovar é simples: nenhum lançamento pode sumir nem aparecer duas vezes.
