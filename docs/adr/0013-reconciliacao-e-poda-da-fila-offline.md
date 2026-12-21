# ADR-0013: Reconciliação de lançamentos com mais de 62 dias na `fotoDoAparelho` e poda segura da `fila`

- **Status:** Aceita (Portão 1 aprovado pelo dono em 2026-12-20)
- **Data:** 2026-12-20, detalhada em 2026-12-21 na `SAA-60`
- **Autor:** Tech Lead Máxima
- **Issues Linear:** `SAA-33` (origem), `SAA-60` (decisão 1), `SAA-61` (decisões 2 e 3), `SAA-34` (fotos)

## Contexto e problema

O pacote do campo traz só os eventos com `dia_fato` dos últimos 62 dias, mas os saldos dele já somam todo o histórico aceito. A `fila` do aparelho nunca é podada. Quando um item `aceito` saía da janela, a foto o somava de novo por cima do saldo, inflando ou reduzindo estoque e rebanho. Pelo mesmo motivo, um item em `aguardando_aprovacao` decidido depois da janela ficava preso no aparelho.

## Decisão

1. **O `aceito` que o pacote já traz não soma de novo.** Fora de `pacote.eventos`, o `aceito` só entra na foto se `enviadoEm` for posterior a `pacote.geradoEm` **e** `diaFato` estiver na janela de 62 dias. Sem `enviadoEm`, não entra. `aguardando_envio` continua somado como antes.
   - A janela conta do dia em que o pacote foi gerado, no fuso da fazenda, porque é esse dia que define quais eventos o servidor mandou.
   - `enviadoEm` vem do relógio do aparelho e `geradoEm`, do servidor. Com o aparelho atrasado, o aceite é marcado 1 ms depois do pacote guardado, para o lançamento não sumir da foto até o pacote novo chegar.
   - Sem pacote baixado não há saldo do servidor, então o `aceito` segue na foto.
2. **Reconciliação do que foi decidido depois da janela.** A sincronização confere no servidor os itens locais em `aguardando_aprovacao` que não voltaram no pacote.
3. **Poda segura da `fila`.** Depois de guardar um pacote novo, saem só os itens `aceito` fora da janela, ou confirmados há mais de 7 dias. Nunca saem os demais itens sem solução nem os que têm foto pendente.

## Alternativas consideradas

- **Somar só `aguardando_envio`:** o lançamento recém-aceito sumiria da foto quando o pacote novo não chegasse.
- **Mandar todos os eventos no pacote:** o download cresceria sem limite no celular.
- **Só podar a fila:** deixaria o saldo errado até a poda rodar.

## Consequências e riscos

- Estoque e rebanho deixam de ser contados duas vezes.
- Um `aceito` com mais de 62 dias só aparece no aparelho quando o pacote novo chega.
- As decisões 2 e 3 dependem da `SAA-61`; até lá a `fila` continua crescendo.

## Checklist de seções

- [x] Contexto e problema
- [x] Decisão
- [x] Alternativas consideradas
- [x] Consequências e riscos
- [x] Dados/PII: não se aplica: nenhum dado pessoal novo é gravado ou enviado
- [x] Acesso e permissões: não se aplica: nenhuma permissão ou RLS muda
- [x] Retenção e expurgo: a decisão 3 define o que sai da `fila`; a decisão 1 não apaga nada
- [x] Rollback/reversão: reverter o PR; não há migration nem mudança no formato do banco do aparelho
- [x] Dependências e impacto: `packages/dominio`, `packages/aplicacao`; `SAA-61` e `SAA-34` partem daqui
- [x] Plano de migração/adoção: vale na próxima abertura do app, inclusive para itens já guardados na fila
