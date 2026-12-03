import type { LeitorDePadroesVigentes, LeitorDoRebanhoAtual, LoteDoRebanhoAtual } from '@central/aplicacao';
import {
  criarCabecas,
  falha,
  sucesso,
  type CabecasDaCategoria,
  type CategoriaAnimal,
  type Resultado,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { COLUNAS_DO_LOTE_ATIVO, linhaDaComposicaoDaLinha, type LinhaDoLoteAtivo } from '../linhasDoRebanho.ts';
import {
  converterTodas,
  falhaDaConsulta,
  lerResposta,
  LINHA_INVALIDA,
  type LinhaInvalida,
} from '../respostaDaLeitura.ts';

export function cabecasPorCategoriaDosLotes(
  linhas: ReadonlyArray<LinhaDoLoteAtivo>,
): Resultado<ReadonlyArray<CabecasDaCategoria>, LinhaInvalida> {
  const somadas = new Map<CategoriaAnimal, number>();
  for (const lote of linhas) {
    for (const linha of lote.lote_composicao) {
      const convertida = linhaDaComposicaoDaLinha(linha);
      if (!convertida.ok) return convertida;
      const { categoria, cabecas } = convertida.valor;
      if (categoria === 'a_revisar') continue;
      somadas.set(categoria, (somadas.get(categoria) ?? 0) + cabecas);
    }
  }
  return converterTodas([...somadas], ([categoria, total]) => {
    const cabecas = criarCabecas(total);
    return cabecas.ok ? sucesso({ categoria, cabecas: cabecas.valor }) : falha(LINHA_INVALIDA);
  });
}

export type LinhaDoSuplementoAtual = { readonly lote_id: string; readonly suplemento_id: string };

export function lotesComSuplementoAtual(
  lotes: ReadonlyArray<LinhaDoLoteAtivo>,
  suplementos: ReadonlyArray<LinhaDoSuplementoAtual>,
): Resultado<ReadonlyArray<LoteDoRebanhoAtual>, LinhaInvalida> {
  const doLote = new Map(suplementos.map(({ lote_id: loteId, suplemento_id: id }) => [loteId, id]));
  const convertidos: LoteDoRebanhoAtual[] = [];
  for (const lote of lotes) {
    for (const linha of lote.lote_composicao) {
      const convertida = linhaDaComposicaoDaLinha(linha);
      if (!convertida.ok) return convertida;
      const { categoria, cabecas } = convertida.valor;
      if (categoria === 'a_revisar') continue;
      convertidos.push({ categoria, cabecas, suplementoId: doLote.get(lote.id) ?? null });
    }
  }
  return sucesso(convertidos);
}

async function lerLinhas(cliente: ClienteSupabase, fazendaId: string) {
  return cliente
    .from('lote')
    .select(COLUNAS_DO_LOTE_ATIVO)
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'ativo')
    .order('nome');
}

export function criarLeitorDoRebanhoAtualSupabase(cliente: ClienteSupabase): LeitorDoRebanhoAtual {
  return {
    lerCabecasPorCategoria: async (fazendaId) =>
      lerResposta(await lerLinhas(cliente, fazendaId), cabecasPorCategoriaDosLotes),
    lerLotesAtivos: async (fazendaId) => {
      const [lotes, suplementos] = await Promise.all([
        lerLinhas(cliente, fazendaId),
        cliente.rpc('ler_suplemento_atual_dos_lotes', { p_fazenda_id: fazendaId }),
      ]);
      if (suplementos.error !== null) return falha(falhaDaConsulta(suplementos.status));
      return lerResposta(lotes, (linhas) => lotesComSuplementoAtual(linhas, suplementos.data));
    },
  };
}

export function criarLeitorDePadroesVigentesSupabase(cliente: ClienteSupabase): LeitorDePadroesVigentes {
  return {
    lerVersaoVigente: async (tipo) => {
      const lido = await cliente
        .from('padrao_versao')
        .select('numero')
        .eq('tipo', tipo)
        .eq('estado', 'publicada')
        .order('numero', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lido.error !== null) return falha(falhaDaConsulta(lido.status));
      return lido.data === null ? falha({ codigo: 'falha_no_servidor' }) : sucesso(lido.data.numero);
    },
  };
}
