# ADR 0008 · Central Máxima: sincronização offline (decisão por prova de conceito)

> Autor: Arquiteto · Data: 27/11/2026 · Status: **aceita em parte**. Os princípios estão aceitos; **o motor será escolhido pela prova de conceito**, e esta ADR será atualizada com o resultado.
> Decisões de origem: D-189, D-202, D-206 a D-209, D-222, D-712, D-713, D-711, D-729 em [`docs/produto/central-maxima/decisoes-de-produto.md`](../produto/central-maxima/decisoes-de-produto.md)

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
3. **O aparelho baixa a fazenda com o histórico completo** (D-712). Se a prova mostrar que isso não cabe no Android de entrada, a alternativa é uma janela de histórico, e a decisão volta para o dono.
4. **Sem limite de dias offline** (D-209): o app sempre deixa lançar e mostra um aviso forte depois de X dias sem sincronizar.
5. **Rascunhos de planos têm trava** por usuário; quem libera a trava é o gestor (D-208, D-222).
6. **Fotos e áudios** são comprimidos e enviados em segundo plano (D-729).
7. **Toda sincronização é observável** no painel de saúde por fazenda e aparelho (D-733).

## Opções em avaliação
| Opção | Prós | Contras |
|---|---|---|
| A. Evoluir a fila própria (outbox + Dexie) para eventos | Já conhecida e testada; sem dependência nem custo externos | Muito código próprio para manter; foi a área mais instável |
| B. Motor pronto compatível com Supabase (ex.: PowerSync) | Sincronização, cache local e reconexão prontos | Dependência externa, custo mensal, curva de aprendizado; precisa encaixar com eventos e versões |

## Prova de conceito (D-711)
Feita num **Android de entrada real**, com dados sintéticos de uma fazenda de **30 mil cabeças e 300 pastos**, e anos de eventos. Mede:
- tamanho do pacote e tempo do primeiro download;
- tempo para abrir as telas principais com a fazenda grande;
- 7 dias offline com centenas de eventos, depois a sincronização;
- conflito entre dois aparelhos no mesmo lote;
- consumo de memória e bateria;
- esforço para adicionar um tipo novo de evento;
- custo mensal do motor pronto para a escala de D-232;
- execução das Edge Functions (limite de tempo e memória, D-718).

O resultado vem numa atualização desta ADR, com a escolha do motor e o limite do pacote offline (D-743).

## Consequências
- O modelo de dados (eventos, versões, datas) **não depende** da escolha do motor e pode avançar em paralelo à prova.
- A prova de conceito é **pré-requisito** para construir qualquer tela de campo.

## Explicação para o dono
Funcionar sem internet é o que mais deu trabalho no app atual, e a Central vai exigir muito mais disso. Antes de escolher se continuamos com o nosso próprio mecanismo ou adotamos uma ferramenta pronta, vamos fazer um teste rápido num celular barato de verdade, com uma fazenda grande simulada. O teste mede se cabe, se é rápido e se aguenta dias sem sinal. A escolha sai dos números, não de opinião.
