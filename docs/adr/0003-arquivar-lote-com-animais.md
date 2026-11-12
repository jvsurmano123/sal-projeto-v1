# ADR 0003 — Arquivar lote com animais zerando a quantidade

- **Status:** aceito e em produção desde 11/11/2026, à noite (horário de Brasília). A migração foi aplicada pelo MCP, e o app foi publicado na Vercel pelo commit `246902f`.
- **Data:** 2026-11-11
- **Complementa:** [ADR 0001 — Arquivar lotes em vez de apagar](0001-arquivar-lotes-em-vez-de-apagar.md)
- **Migração:** [`supabase/migrations/0030_arquivar_lote_com_animais.sql`](../../supabase/migrations/0030_arquivar_lote_com_animais.sql)
- **Testes:** [`supabase/tests/arquivamento_de_lotes.sql`](../../supabase/tests/arquivamento_de_lotes.sql) (banco, cobre 0028 e 0030) e [`src/__tests__/arquivamentoLotes.test.tsx`](../../src/__tests__/arquivamentoLotes.test.tsx) (front)
- **Numeração:** a migração 0029 e o ADR 0002 estão reservados pelo trabalho de segurança da branch `fix/fechar-acesso-anonimo`, que ainda não foi publicado.

## Contexto

O usuário pediu para poder arquivar lotes que ainda têm animais: desativar o lote, zerar a quantidade e fazê-lo sumir das listas.

Situação medida no banco em 11/11/2026, com a 0028 em produção:

- `excluir_lote` recusava lote com histórico e animais (`LOTE_COM_ANIMAIS`). Dos 316 lotes ativos, 275 tinham animais, e 171 deles também tinham histórico. Esses 171 só saíam da lista depois de transferir os animais ou registrar a saída.
- Lote sem histórico era apagado de vez, mesmo com animais. Junto com o lote, sumia o registro de que aqueles animais existiam.
- Nada impedia um lote arquivado de ter `animal_count > 0`.
- O front reconstrói o rebanho dia a dia andando para trás a partir do `animal_count` atual e das transferências do pasto. Esse cálculo existe em seis cópias:
  - dashboard: meta x realizado e consumo médio;
  - relatório de desvios: PDF e Excel, cada um com duas cópias;
  - histórico de distribuições.

  Se o `animal_count` fosse zerado sem esses cálculos saberem, o lote apareceria com 0 animais em todo o passado. Ele sairia das médias de g/cab/dia dos meses em que existiu.

## Decisão

1. A tabela `lots` ganha `animais_ao_arquivar` (inteiro, padrão 0). A constraint `lots_arquivado_sem_animais` garante que lote arquivado tem `animal_count = 0`. Assim, lote arquivado não soma em nenhum total de rebanho, nem fora do app.
2. A função vira `excluir_lote(p_lot_id, p_motivo, p_zerar_animais default false)`:

   | Situação do lote | Resultado |
   |---|---|
   | sem animais e sem histórico | apagado (`LOTE_EXCLUIDO`) |
   | sem animais e com histórico | arquivado (`LOTE_ARQUIVADO`), como na 0028 |
   | com animais, sem `p_zerar_animais` | recusado (`LOTE_COM_ANIMAIS`) |
   | com animais e `p_zerar_animais = true` | arquivado com `animal_count = 0` e o número guardado em `animais_ao_arquivar` |

   - Lote com animais nunca é apagado de vez, mesmo sem histórico.
   - Zerar animais exige admin, ou capataz do retiro do lote. É a mesma regra da RLS de edição de lotes. Os outros perfis recebem `PERMISSAO_NEGADA`.
   - A assinatura antiga `(uuid, text)` foi removida, para o PostgREST não ficar com duas candidatas. Chamadas com `{p_lot_id, p_motivo}` continuam funcionando com o padrão `false`.
3. `desarquivar_lote` devolve os animais guardados: `animal_count` recebe `animais_ao_arquivar`, e o campo volta a 0.
4. No front:
   - **Diálogo de exclusão:** para lote com animais, mostra a conta "N → 0" e exige marcar "Zerar a quantidade (N animais) e arquivar o lote". O botão passa a se chamar "Zerar e arquivar". Quem não é admin nem capataz vê o aviso, e o botão fica travado.
   - **Fila offline:** a exclusão guarda `zerar_animais`. Operação enfileirada antes da mudança não tem o campo e vai sem confirmação, então o banco recusa.
   - **Aba "Arquivados":** ganhou a coluna "Animais zerados". Desarquivar um lote que volta com animais pede confirmação.
   - **Reconstrução de rebanho:** as seis cópias passam as transferências do pasto por `comSaidaDoArquivamento` ([`src/entities/lots/arquivamento.ts`](../../src/entities/lots/arquivamento.ts)). O arquivamento entra como uma saída dos animais guardados, na data em que aconteceu. As transferências do pasto depois dessa data são de outros lotes e ficam de fora.

## Alternativas descartadas

- **Arquivar sem zerar (manter `animal_count`).** O pedido era zerar. Além disso, o lote arquivado continuaria somando em qualquer lugar sem filtro de arquivado, como o painel de gestão, que lê `lots` direto.
- **Zerar sempre que excluir, sem a confirmação `p_zerar_animais`.** Versões antigas do app, ainda em cache nos celulares, avisam que "a exclusão será recusada". O banco passaria a zerar sem o usuário ter visto o aviso certo.
- **Registrar a saída como morte, ou criar uma tabela de movimentações do rebanho.** Morte tem causa e entra no relatório de mortalidade. Uma tabela de eventos seria a solução completa, mas exigiria refazer as seis reconstruções e as transferências. A data de arquivamento e `animais_ao_arquivar` bastam para reconstruir o passado do lote.

## Consequências

- O lote some das telas operacionais. Nos relatórios, os animais dele contam até a data do arquivamento.
- Desarquivar devolve os animais. Se eles já estiverem em outro lote, passam a contar em dobro, e por isso o app pede confirmação.
- Entre arquivar e desarquivar, a reconstrução trata o lote como se nunca tivesse sido arquivado: os animais contam nesses dias, sem entregas.
- `reverter_transferencia` de uma transferência cujo lote de destino foi zerado e arquivado:
  - se não houver outro lote ativo no pasto, a reversão é recusada (`LOTE_DESTINO`);
  - se houver, os animais saem desse outro lote. O modelo de transferência já era por pasto.
- Perfis que não editam lotes (suplementador, vaqueiro, controlador) continuam podendo arquivar ou apagar lote sem animais, como na 0028. Só zerar animais exige admin ou capataz.
- No painel de gestão (`painelmaximaagronegocios`), que lê `lots` com a anon key, o lote arquivado passa a valer 0 animais. O painel não conhece o arquivamento, então o lote provavelmente continua listado lá. Isso não foi verificado no código do painel.

## Como verificar

- **Banco:** rodar `supabase/tests/arquivamento_de_lotes.sql` no SQL Editor ou pelo MCP. O teste roda numa transação com `ROLLBACK` e não grava nada. Em 11/11/2026, antes de aplicar, a migração e o teste foram simulados juntos numa transação desfeita em produção: as 39 checagens deram `ok = true`. Depois de aplicada, o teste rodou no banco de produção com o mesmo resultado: 39 de 39.
- **Front:** `pnpm exec vitest run src/__tests__/arquivamentoLotes.test.tsx`, com 36 testes. O teste de `useMonthlyConsumption` falha se a correção da reconstrução for retirada, ou se as transferências posteriores ao arquivamento não forem descartadas. As duas quebras foram testadas.
- **API:**
  - Com a anon key, `excluir_lote` responde 401 (42501, sem permissão), com e sem `p_zerar_animais`. Antes da migração, a chamada com `p_zerar_animais` dava 404 (PGRST202, função não encontrada).
  - `GET /rest/v1/lots?select=animais_ao_arquivar&limit=0` responde 200.
