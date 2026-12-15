import type { LeitorDeNutricao, LeitorDePadroesVigentes, LeitorDoRebanhoAtual } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerLotesAtivos } from './leitoresDoNucleoSupabase.ts';
import {
  custoDoInsumoDaLinha,
  COLUNAS_DA_EMBALAGEM,
  COLUNAS_DA_FORMULA,
  COLUNAS_DO_CUSTO_DO_INSUMO,
  COLUNAS_DO_SUPLEMENTO,
  embalagemDaLinha,
  formulasVigentesDasLinhas,
  suplementoDaLinha,
} from './linhasDaNutricao.ts';
import { cabecasPorCategoriaDosLotes, lotesComSuplementoAtual } from './linhasDoRebanho.ts';
import { converterTodas, lerResposta } from './respostaDaLeitura.ts';
import { juntarTodasAsPaginas } from './todasAsPaginas.ts';

export function criarLeitorDoRebanhoAtualSupabase(cliente: ClienteDoServidor): LeitorDoRebanhoAtual {
  return {
    lerCabecasPorCategoria: async (fazendaId) =>
      lerResposta(await lerLotesAtivos(cliente, fazendaId), cabecasPorCategoriaDosLotes),
    lerLotesAtivos: async (fazendaId) => {
      const [lotes, suplementos] = await Promise.all([
        lerLotesAtivos(cliente, fazendaId),
        juntarTodasAsPaginas((de, ate) =>
          cliente
            .rpc('ler_suplemento_atual_dos_lotes', { p_fazenda_id: fazendaId })
            .order('lote_id')
            .order('suplemento_id')
            .range(de, ate),
        ),
      ]);
      if (suplementos.error !== null) return falha(falhaDoSupabase(suplementos.status));
      return lerResposta(lotes, (linhas) => lotesComSuplementoAtual(linhas, suplementos.data ?? []));
    },
  };
}

export function criarLeitorDeNutricaoSupabase(cliente: ClienteDoServidor): LeitorDeNutricao {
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
  };
}

export function criarLeitorDePadroesVigentesSupabase(cliente: ClienteDoServidor): LeitorDePadroesVigentes {
  return {
    lerVersaoVigente: async (tipo) => {
      const lido = await cliente.from('padrao_versao_vigente').select('numero').eq('tipo', tipo).maybeSingle();
      if (lido.error !== null) return falha(falhaDoSupabase(lido.status));
      return lido.data === null ? falha({ codigo: 'falha_no_servidor' }) : sucesso(lido.data.numero);
    },
  };
}
