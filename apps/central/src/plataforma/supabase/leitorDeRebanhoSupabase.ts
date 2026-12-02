import type { LeitorDeRebanho } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';
import { COLUNAS_DO_LOTE_ATIVO, loteAtivoDaLinha } from './linhasDoRebanho';
import { converterTodas, lerResposta } from './respostaDaLeitura';

export function criarLeitorDeRebanhoSupabase(cliente: ClienteSupabase) {
  return {
    lerLotesAtivos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('lote')
          .select(COLUNAS_DO_LOTE_ATIVO)
          .eq('fazenda_id', fazendaId)
          .eq('situacao', 'ativo')
          .order('nome'),
        (linhas) => converterTodas(linhas, loteAtivoDaLinha),
      ),
  } satisfies LeitorDeRebanho;
}
