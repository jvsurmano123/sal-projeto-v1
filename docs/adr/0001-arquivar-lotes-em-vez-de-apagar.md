# ADR 0001 — Arquivar lotes em vez de apagar

- **Status:** aceito e em produção. Complementado pelo [ADR 0003](0003-arquivar-lote-com-animais.md): lote com animais pode ser arquivado com a quantidade zerada
- **Data:** 2026-11-11
- **Migração:** [`supabase/migrations/0028_arquivamento_de_lotes.sql`](../../supabase/migrations/0028_arquivamento_de_lotes.sql)
- **Testes:** [`supabase/tests/arquivamento_de_lotes.sql`](../../supabase/tests/arquivamento_de_lotes.sql) (banco) e [`src/__tests__/arquivamentoLotes.test.tsx`](../../src/__tests__/arquivamentoLotes.test.tsx) (front)

## Contexto

Situação medida no banco em 11/11/2026, antes da mudança:

- `distributions.lot_id` e `mortes.lot_id` estavam com `ON DELETE CASCADE`: apagar um lote apagava junto as distribuições e mortes dele.
- Até 27/08/2026 o app apagava o lote direto na tabela, levando o histórico junto. Desde então a exclusão passa pela função `excluir_lote`. Ela recusava qualquer lote com distribuição (`LOTE_COM_DISTRIBUICOES`), mas apagava as mortes e os nascimentos do lote.
- Efeito: 207 dos 325 lotes nunca poderiam ser excluídos, e 34 lotes com 0 animais ficavam presos na lista.
- A leitura de `distributions` (RLS) exigia o caminho lote → pasto → retiro. Por isso 287 distribuições de 27 lotes sem pasto estavam invisíveis no app. Na fazenda mais afetada, um admin via 981 das 1.135 distribuições.
- O `DELETE` direto em `lots` continuava liberado pela API para admin e capataz.
- Excluir um pasto apagava os reservatórios dele e, em cascata, as distribuições ligadas a esses reservatórios. Não havia nenhum caso até 11/11/2026.

## Decisão

1. "Excluir lote" passa a ser decidido pelo banco, na função `excluir_lote(p_lot_id, p_motivo)`:
   - **sem histórico** (nenhuma distribuição, morte ou nascimento): o lote é apagado;
   - **com histórico e 0 animais**: o lote é **arquivado**. A função preenche `arquivado_em`, `arquivado_por` e `motivo_arquivamento`, e o lote mantém o pasto;
   - **com histórico e animais**: a exclusão é recusada (`LOTE_COM_ANIMAIS`). Antes, é preciso transferir os animais ou registrar a saída. *(Mudou no ADR 0003: com a confirmação `p_zerar_animais`, o lote é arquivado com a quantidade zerada. Lote com animais também deixou de ser apagado quando não tem histórico.)*
2. A função `desarquivar_lote(p_lot_id)` devolve o lote às listas. Só o admin da fazenda pode usar.
3. **Blindagem do histórico:**
   - as chaves de `distributions` e `mortes` para o lote passam a `ON DELETE RESTRICT`;
   - `distributions.reservoir_id` passa a `ON DELETE SET NULL`;
   - o `DELETE` em `lots` é revogado para `anon` e `authenticated`.
4. A leitura de `distributions` passa a usar `lots.farm_id`, com o pasto opcional. O capataz continua vendo só os retiros dele.
5. As funções que escolhem "o lote do pasto" passam a ignorar lotes arquivados: `executar_transferencia`, `responder_aprovacao_transferencia`, `reverter_transferencia` e `listar_pastures_disponiveis`. `registrar_morte` e `reverter_morte` recusam lote arquivado.
6. No front:
   - as telas operacionais usam `lotesAtivos()` ([`src/entities/lots/arquivamento.ts`](../../src/entities/lots/arquivamento.ts)): rebanho, campo, pastos, transferência, suplementos, nascimentos e números do dashboard;
   - histórico e relatórios usam a lista completa;
   - a tela de Rebanho ganhou confirmação com motivo opcional e a aba "Arquivados", onde o admin pode desarquivar.

### Por que o lote arquivado mantém o pasto

Os relatórios descobrem o pasto e o retiro da distribuição pelo lote ([`useReports.ts`](../../src/features/reports/hooks/useReports.ts)). Se o arquivamento limpasse o pasto, o histórico desses lotes sumiria dos relatórios, como acontecia com as 287 distribuições.

## Alternativas descartadas

- **Apagar o lote e copiar nome e pasto em cada distribuição (FK `SET NULL`).** A RLS e os relatórios dependem do lote. Seria preciso reescrever os dois, e as distribuições órfãs ficariam invisíveis.
- **Gravar `farm_id` e `pasture_id` em cada distribuição.** Isso também recuperaria as 287 distribuições, mas exigiria trigger, preenchimento retroativo e mudança no fluxo de campo. Ajustar a RLS para usar a fazenda do lote teve o mesmo efeito com menos mudança. Fica como evolução, caso seja preciso saber o pasto exato de cada entrega mesmo depois de alguém editar o pasto do lote.

## Consequências

- Lote com histórico sai das listas, mas continua nos relatórios com o nome.
- Quem pode excluir ou arquivar segue a regra da exclusão anterior: usuário da fazenda, e capataz só nos retiros dele.
- Excluir uma fazenda que tenha histórico passa a falhar por causa do `RESTRICT`. O app não tem fluxo de exclusão de fazenda.
- `reverter_transferencia`: se o lote de origem estiver arquivado, os animais voltam para um lote novo ("Lote") no pasto de origem. Para reaproveitar o lote antigo, desarquive-o antes.
- Duas funções ficaram sem alteração:
  - `solicitar_transferencia` não é chamada pelo app e usa `ON CONFLICT (pasture_id)` sem a constraint correspondente;
  - a página antiga `src/pages/Herd.tsx` (sem rota) ainda faz `DELETE` direto, mas agora o banco recusa.

## Como verificar

- **Banco:** rodar `supabase/tests/arquivamento_de_lotes.sql` no SQL Editor ou pelo MCP. O teste roda numa transação com `ROLLBACK` e não grava nada. Em 11/11/2026, as 23 checagens desta decisão deram `ok = true`. Depois, o arquivo passou a cobrir também a 0030 (ver ADR 0003).
- **Front:** `pnpm exec vitest run src/__tests__/arquivamentoLotes.test.tsx`. Eram 23 testes nesta decisão; o arquivo foi ampliado no ADR 0003.
