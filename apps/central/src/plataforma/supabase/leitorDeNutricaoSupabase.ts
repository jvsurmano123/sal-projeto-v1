import type { LeitorDeNutricao } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';
import {
  COLUNAS_DA_EMBALAGEM,
  COLUNAS_DA_FORMULA,
  COLUNAS_DO_CUSTO_DO_INSUMO,
  COLUNAS_DO_SUPLEMENTO,
  custoDoInsumoDaLinha,
  embalagemDaLinha,
  formulasVigentesDasLinhas,
  suplementoDaLinha,
} from './linhasDaNutricao';
import { converterTodas, lerResposta } from './respostaDaLeitura';

export function criarLeitorDeNutricaoSupabase(cliente: ClienteSupabase) {
  return {
    lerSuplementos: async (fazendaId) =>
      lerResposta(
        await cliente.from('suplemento').select(COLUNAS_DO_SUPLEMENTO).eq('fazenda_id', fazendaId).eq('ativo', true),
        (linhas) => converterTodas(linhas, suplementoDaLinha),
      ),
    lerEmbalagensAtivas: async (fazendaId) =>
      lerResposta(
        await cliente.from('embalagem').select(COLUNAS_DA_EMBALAGEM).eq('fazenda_id', fazendaId).eq('ativo', true),
        (linhas) => converterTodas(linhas, embalagemDaLinha),
      ),
    lerFormulasVigentes: async (fazendaId) =>
      lerResposta(
        await cliente.from('formula').select(COLUNAS_DA_FORMULA).eq('fazenda_id', fazendaId),
        formulasVigentesDasLinhas,
      ),
    lerCustosDosInsumos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('insumo_fazenda')
          .select(COLUNAS_DO_CUSTO_DO_INSUMO)
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true),
        (linhas) => converterTodas(linhas, custoDoInsumoDaLinha),
      ),
  } satisfies LeitorDeNutricao;
}
