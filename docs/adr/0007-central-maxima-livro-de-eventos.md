# ADR 0007 · Central Máxima: livro de eventos para rebanho, estoque e consumo

> Autor: Arquiteto · Data: 27/11/2026 · Status: **aceita** pelo dono em 27/11/2026
> Decisões de origem: D-062, D-093, D-206, D-216, D-335 a D-337, D-707 a D-710, D-730 em [`docs/produto/central-maxima/decisoes-de-produto.md`](../produto/central-maxima/decisoes-de-produto.md)

## Contexto
No Sal, o lote guarda só o valor atual de pasto, categoria, suplemento e peso. Mudar um desses valores reescreve o passado, e o g/cab/dia por categoria e a projeção de rebanho ficam frágeis (seção 23 do registro). A Central precisa de:
- **histórico** de cada lote (D-062);
- **recálculo** quando chegam lançamentos atrasados do offline (D-093);
- **detecção de conflito** entre aparelhos (D-206);
- **auditoria total** com antes e depois (D-216);
- **correção** sem perder rastreabilidade (D-335 a D-337).

## Opções consideradas
| Opção | Prós | Contras |
|---|---|---|
| **A. Livro de eventos imutável + foto atual calculada** | Histórico, recálculo, conflito e auditoria vêm do próprio modelo | Modelo menos familiar; exige projeções bem testadas |
| B. Tabelas de estado + tabelas de histórico | Familiar | Histórico e recálculo dependem de manter duas coisas em sincronia |

## Decisão
**Opção A, só para rebanho, estoque e consumo.**
1. **Todo fato é um evento imutável**: compra, venda, transferência (entre pastos e entre fazendas), divisão e fusão de lotes, pesagem, nascimento, morte, desmama, mudança de categoria, abate, distribuição no cocho, batida, entrada, baixa e ajuste de estoque, aplicação sanitária e execução de trato.
2. **A foto atual** (composição de cada lote, local, saldo de estoque) é **calculada dos eventos e guardada** para leitura rápida. Pode ser reconstruída a qualquer momento.
3. **Correção é um evento de correção**: o evento original nunca muda. O "apagar" do admin é um evento de anulação, que some das telas normais mas continua no histórico e na auditoria.
4. **Cada evento guarda duas datas**: quando aconteceu, no "dia da fazenda" (fuso cadastrado da fazenda, sem UTC), e quando foi registrado e sincronizado, em UTC. Os cálculos usam a data do fato.
5. **Cada evento carrega a versão da entidade** que o aparelho conhecia (lote, pasto, item de estoque), base da detecção de conflito (ADR 0008).
6. **Cadastros e planos** (clientes, fazendas, pastos, fórmulas, PAN, metas, contratos, padrões) **não** são eventos: usam tabelas tradicionais com auditoria completa e o mecanismo genérico de documento versionado (D-724).

## Consequências
- **Mais fácil:** linha do tempo do lote e do pasto (D-604) direto do livro; recalcular qualquer mês com dados atrasados; auditoria sem esforço extra; reconstruir a foto atual se ela corromper.
- **Mais difícil:** cada tipo de evento precisa de regra de aplicação, validação e reversão no núcleo (ADR 0006); a migração precisa **reconstruir eventos** a partir dos dados atuais das 15 fazendas.
- **Vigiar:** o crescimento do livro (fazenda grande com anos de distribuição diária), que influencia o pacote offline (D-712); o tempo de reconstrução da foto atual; a ordem dos eventos com a mesma data de fato.

## Explicação para o dono
Em vez de guardar só "como o lote está hoje", a Central guarda cada coisa que aconteceu com ele, como um livro-caixa: entrou, mudou de pasto, foi pesado, morreu um, foi abatido. O "como está hoje" é a soma desse livro. Por isso dá para ver a história de qualquer lote, refazer as contas quando um celular sincroniza atrasado e corrigir um erro sem apagar o registro original. Pastos, fórmulas e planos continuam como cadastros normais, mas com histórico de quem mudou o quê.
