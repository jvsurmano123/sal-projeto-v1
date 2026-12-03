import {
  criarCabecas,
  criarPesoMedio,
  falha,
  sucesso,
  type CabecasDaCategoria,
  type CategoriaAnimal,
  type CategoriaDoLote,
  type LinhaDaComposicao,
  type Resultado,
} from '@central/dominio';
import type { LocalDoLote, LoteAtivo, LoteDoRebanhoAtual } from '@central/aplicacao';
import { converterTodas, LINHA_INVALIDA, type LinhaInvalida } from './respostaDaLeitura.ts';

export const COLUNAS_DO_LOTE_ATIVO = `id, nome, local_tipo, local_id,
  lote_composicao (cabecas, peso_medio_kg, peso_estimado, categoria_animal (codigo))`;

export type LinhaDaComposicaoDoLote = {
  readonly cabecas: number;
  readonly peso_medio_kg: number | null;
  readonly peso_estimado: boolean;
  readonly categoria_animal: { readonly codigo: string } | null;
};

export type LinhaDoLoteAtivo = {
  readonly id: string;
  readonly nome: string;
  readonly local_tipo: string;
  readonly local_id: string;
  readonly lote_composicao: ReadonlyArray<LinhaDaComposicaoDoLote>;
};

const CATEGORIAS_DO_LOTE: Readonly<Record<CategoriaDoLote, true>> = {
  bezerro_mamando: true,
  bezerra_mamando: true,
  bezerro_desmamado: true,
  bezerra_desmamada: true,
  garrote: true,
  tourinho: true,
  novilha: true,
  boi_magro: true,
  novilha_erada: true,
  boi_terminacao: true,
  vaca_solteira: true,
  vaca_prenhe: true,
  vaca_com_cria: true,
  primipara: true,
  vaca_descarte: true,
  touro: true,
  touro_descarte: true,
  rufiao: true,
  a_revisar: true,
};

function ehCategoriaDoLote(codigo: string): codigo is CategoriaDoLote {
  return Object.hasOwn(CATEGORIAS_DO_LOTE, codigo);
}

function localDaLinha(linha: LinhaDoLoteAtivo): Resultado<LocalDoLote, LinhaInvalida> {
  if (linha.local_tipo === 'pasto') return sucesso({ tipo: 'pasto', pastoId: linha.local_id });
  if (linha.local_tipo === 'curral') return sucesso({ tipo: 'curral' });
  return falha(LINHA_INVALIDA);
}

export function linhaDaComposicaoDaLinha(linha: LinhaDaComposicaoDoLote): Resultado<LinhaDaComposicao, LinhaInvalida> {
  const codigo = linha.categoria_animal?.codigo ?? '';
  const cabecas = criarCabecas(linha.cabecas);
  if (!ehCategoriaDoLote(codigo) || !cabecas.ok) {
    return falha(LINHA_INVALIDA);
  }
  if (linha.peso_medio_kg === null) {
    return sucesso({ categoria: codigo, cabecas: cabecas.valor });
  }
  const pesoMedio = criarPesoMedio(linha.peso_medio_kg, linha.peso_estimado ? 'estimado' : 'pesagem');
  return pesoMedio.ok
    ? sucesso({ categoria: codigo, cabecas: cabecas.valor, pesoMedio: pesoMedio.valor })
    : falha(LINHA_INVALIDA);
}

export function loteAtivoDaLinha(linha: LinhaDoLoteAtivo): Resultado<LoteAtivo, LinhaInvalida> {
  const local = localDaLinha(linha);
  const composicao = converterTodas(linha.lote_composicao, linhaDaComposicaoDaLinha);
  if (!local.ok) return local;
  if (!composicao.ok) return composicao;
  return sucesso({ loteId: linha.id, nome: linha.nome, local: local.valor, composicao: composicao.valor });
}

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
