import type { LeitorDePastagem } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';
import {
  COLUNAS_DA_VEDACAO,
  COLUNAS_DO_PARAMETRO_DO_PASTO,
  COLUNAS_DO_PASTO,
  parametrosDoPastoDaLinha,
  pastosDasLinhas,
  vedacaoDaLinha,
} from './linhasDaPastagem';
import { converterTodas, lerResposta } from './respostaDaLeitura';
import { lerFichaDoPasto } from './fichaDoPastoSupabase';

export function criarLeitorDePastagemSupabase(cliente: ClienteSupabase) {
  return {
    lerPastos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('pasto')
          .select(COLUNAS_DO_PASTO)
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true)
          .order('nome'),
        pastosDasLinhas,
      ),
    lerParametrosDosPastos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('pasto_parametro')
          .select(COLUNAS_DO_PARAMETRO_DO_PASTO)
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true),
        (linhas) => converterTodas(linhas, parametrosDoPastoDaLinha),
      ),
    lerVedacoes: async (fazendaId) =>
      lerResposta(
        await cliente.from('periodo_vedacao').select(COLUNAS_DA_VEDACAO).eq('fazenda_id', fazendaId).eq('ativo', true),
        (linhas) => converterTodas(linhas, vedacaoDaLinha),
      ),
    lerFichaDoPasto: (fazendaId, pastoId) => lerFichaDoPasto(cliente, fazendaId, pastoId),
  } satisfies LeitorDePastagem;
}
